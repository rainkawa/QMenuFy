<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Request;
use QMenuFy\Response;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

Request::requireMethod('POST');

if (
    QMENUFY_ENVIRONMENT === 'production'
    || getenv('QMENUFY_ALLOW_PUBLIC_REGISTRATION') !== '1'
) {
    Response::error(
        'Public account registration is disabled. Contact QMenuFy.',
        403
    );
}

Auth::startSession();
Auth::verifyCsrf();

$data = Request::json();

$name = trim((string) ($data['name'] ?? ''));
$email = strtolower(trim((string) ($data['email'] ?? '')));
$password = $data['password'] ?? '';

if (strlen($name) < 2 || strlen($name) > 120) {
    Response::error('Name must be between 2 and 120 bytes.', 422);
}

if (
    strlen($email) > 190
    || !filter_var($email, FILTER_VALIDATE_EMAIL)
) {
    Response::error('A valid email address is required.', 422);
}

if (
    !is_string($password)
    || strlen($password) < 12
    || strlen($password) > 72
) {
    Response::error(
        'Password must be between 12 and 72 bytes.',
        422
    );
}

if (Auth::isRateLimited('register', $email)) {
    Response::error(
        'Too many registration attempts. Try again in 15 minutes.',
        429
    );
}

$passwordHash = password_hash($password, PASSWORD_DEFAULT);

if ($passwordHash === false) {
    Response::error('Unable to secure the password.', 500);
}

try {
    $statement = Database::connection()->prepare(
        "INSERT INTO users (name, email, password_hash)
         VALUES (:name, :email, :password_hash)"
    );

    $statement->execute([
        'name' => $name,
        'email' => $email,
        'password_hash' => $passwordHash,
    ]);
} catch (\PDOException $exception) {
    if ($exception->getCode() === '23000') {
        Auth::recordAttempt('register', $email, false);

        Response::error(
            'An account with this email already exists.',
            409
        );
    }

    throw $exception;
}

Auth::recordAttempt('register', $email, true);

Response::success([
    'message' => 'Account created. You can now log in.',
], 201);
