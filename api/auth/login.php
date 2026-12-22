<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Request;
use QMenuFy\Response;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

Request::requireMethod('POST');
Auth::startSession();
Auth::verifyCsrf();

$data = Request::json();

$email = strtolower(trim((string) ($data['email'] ?? '')));
$password = $data['password'] ?? '';

if (
    strlen($email) > 190
    || !filter_var($email, FILTER_VALIDATE_EMAIL)
    || !is_string($password)
    || $password === ''
    || strlen($password) > 72
) {
    Response::error('Invalid email or password.', 401);
}

if (Auth::isRateLimited('login', $email)) {
    Response::error(
        'Too many login attempts. Try again in 15 minutes.',
        429
    );
}

$statement = Database::connection()->prepare(
    "SELECT id, name, email, password_hash, status
     FROM users
     WHERE email = :email
     LIMIT 1"
);

$statement->execute(['email' => $email]);
$user = $statement->fetch();

$valid = is_array($user)
    && $user['status'] === 'active'
    && password_verify($password, $user['password_hash']);

Auth::recordAttempt('login', $email, $valid);

if (!$valid) {
    Response::error('Invalid email or password.', 401);
}

$userId = (int) $user['id'];

Auth::establishSession($userId);

$update = Database::connection()->prepare(
    "UPDATE users
     SET last_login_at = UTC_TIMESTAMP()
     WHERE id = :id"
);

$update->execute(['id' => $userId]);

Response::success([
    'user' => [
        'id' => $userId,
        'name' => $user['name'],
        'email' => $user['email'],
    ],
    'csrf_token' => Auth::csrfToken(),
]);
