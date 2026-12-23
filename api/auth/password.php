<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Request;
use QMenuFy\Response;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

Request::requireMethod('POST');

$userId = Auth::currentUserId();

if ($userId === null) {
    Response::error('Authentication required.', 401);
}

Auth::verifyCsrf();

$data = Request::json();
$currentPassword = $data['current_password'] ?? null;
$newPassword = $data['new_password'] ?? null;

if (
    !is_string($currentPassword)
    || $currentPassword === ''
    || strlen($currentPassword) > 72
) {
    Response::error('Current password is required.', 422);
}

if (
    !is_string($newPassword)
    || strlen($newPassword) < 12
    || strlen($newPassword) > 72
) {
    Response::error('New password must be between 12 and 72 bytes.', 422);
}

if (hash_equals($currentPassword, $newPassword)) {
    Response::error('New password must be different from the current password.', 422);
}

$db = Database::connection();

$statement = $db->prepare(
    "SELECT email, password_hash
     FROM users
     WHERE id = :id AND status = 'active'
     LIMIT 1"
);
$statement->execute(['id' => $userId]);
$user = $statement->fetch();

if (!is_array($user)) {
    Auth::destroySession();
    Response::error('Authentication required.', 401);
}

$email = (string) $user['email'];

if (Auth::isRateLimited('password', $email)) {
    Response::error('Too many password attempts. Try again in 15 minutes.', 429);
}

$valid = password_verify($currentPassword, $user['password_hash']);
Auth::recordAttempt('password', $email, $valid);

if (!$valid) {
    Response::error('Current password is incorrect.', 403);
}

$passwordHash = password_hash($newPassword, PASSWORD_DEFAULT);

if ($passwordHash === false) {
    Response::error('Unable to secure the new password.', 500);
}

$update = $db->prepare(
    "UPDATE users SET password_hash = :password_hash WHERE id = :id"
);
$update->execute([
    'password_hash' => $passwordHash,
    'id' => $userId,
]);

// Rotate the session ID and issue a fresh CSRF token.
Auth::establishSession($userId);

Response::success([
    'message' => 'Password changed successfully.',
    'csrf_token' => Auth::csrfToken(),
]);
