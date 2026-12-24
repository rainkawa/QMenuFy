<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Request;
use QMenuFy\Response;
use QMenuFy\PlatformAccess;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

Request::requireMethod('PATCH');

$adminId = PlatformAccess::requireAdmin();
Auth::verifyCsrf();

$customerId = filter_var(
    $_GET['id'] ?? '',
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($customerId === false) {
    Response::error('A valid customer ID is required.', 400);
}

$body = Request::json();

foreach (array_keys($body) as $key) {
    if ($key !== 'status') {
        Response::error('Unsupported field.', 422);
    }
}

$status = $body['status'] ?? null;

if (!in_array($status, ['active', 'inactive'], true)) {
    Response::error('Status must be active or inactive.', 422);
}

$db = Database::connection();

$check = $db->prepare(
    "SELECT
        u.id,
        u.name,
        u.email,
        u.status,
        EXISTS(
            SELECT 1
            FROM platform_admins pa
            WHERE pa.user_id = u.id
        ) AS is_platform_admin,
        EXISTS(
            SELECT 1
            FROM restaurant_users ru
            WHERE ru.user_id = u.id
              AND ru.role = 'owner'
        ) AS owns_restaurant
     FROM users u
     WHERE u.id = :id
     LIMIT 1"
);

$check->execute(['id' => (int) $customerId]);
$customer = $check->fetch();

if (!is_array($customer)) {
    Response::error('Customer account not found.', 404);
}

if ((int) $customer['is_platform_admin'] === 1) {
    Response::error(
        'Platform administrator accounts cannot be changed here.',
        403
    );
}

if ((int) $customer['owns_restaurant'] !== 1) {
    Response::error('Customer account not found.', 404);
}

if ($customer['status'] === $status) {
    Response::success([
        'message' => 'Customer account already has this status.',
        'customer' => [
            'id' => (int) $customer['id'],
            'name' => $customer['name'],
            'email' => $customer['email'],
            'status' => $customer['status'],
        ],
    ]);
}

$db->beginTransaction();

try {
    $update = $db->prepare(
        "UPDATE users
         SET status = :status
         WHERE id = :id"
    );

    $update->execute([
        'status' => $status,
        'id' => (int) $customerId,
    ]);

    PlatformAccess::log(
        $adminId,
        'Customer account status changed',
        $customer['email'] . ' → ' . $status
    );

    $db->commit();
} catch (Throwable $exception) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }

    throw $exception;
}

Response::success([
    'message' => 'Customer account status updated.',
    'customer' => [
        'id' => (int) $customer['id'],
        'name' => $customer['name'],
        'email' => $customer['email'],
        'status' => $status,
    ],
]);
