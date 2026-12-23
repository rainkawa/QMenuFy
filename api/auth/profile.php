<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Request;
use QMenuFy\Response;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

Request::requireMethod('PATCH');

$userId = Auth::currentUserId();

if ($userId === null) {
    Response::error('Authentication required.', 401);
}

Auth::verifyCsrf();

$data = Request::json();
$name = $data['name'] ?? null;
$currentPassword = $data['current_password'] ?? null;

if (!is_string($name)) {
    Response::error('Name is required.', 422);
}

$name = trim($name);

if (strlen($name) < 2 || strlen($name) > 120) {
    Response::error('Name must be between 2 and 120 bytes.', 422);
}

if (!is_string($currentPassword) || $currentPassword === '' || strlen($currentPassword) > 72) {
    Response::error('Current password is required.', 422);
}

$db = Database::connection();

$statement = $db->prepare(
    "SELECT password_hash FROM users WHERE id = :id AND status = 'active' LIMIT 1"
);
$statement->execute(['id' => $userId]);
$user = $statement->fetch();

if (!is_array($user) || !password_verify($currentPassword, $user['password_hash'])) {
    Response::error('Current password is incorrect.', 403);
}

$update = $db->prepare(
    "UPDATE users SET name = :name WHERE id = :id"
);
$update->execute([
    'name' => $name,
    'id' => $userId,
]);

Response::success([
    'user' => [
        'id' => $userId,
        'name' => $name,
    ],
    'message' => 'Account profile updated.',
]);
