<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Request;
use QMenuFy\Response;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

Request::requireMethod('GET');

$userId = Auth::currentUserId();

if ($userId === null) {
    Response::error('Authentication required.', 401);
}

$statement = Database::connection()->prepare(
    "SELECT id, name, email, status
     FROM users
     WHERE id = :id
     LIMIT 1"
);

$statement->execute(['id' => $userId]);
$user = $statement->fetch();

if (!is_array($user) || $user['status'] !== 'active') {
    Auth::destroySession();
    Response::error('Authentication required.', 401);
}

Response::success([
    'user' => [
        'id' => (int) $user['id'],
        'name' => $user['name'],
        'email' => $user['email'],
    ],
    'csrf_token' => Auth::csrfToken(),
]);
