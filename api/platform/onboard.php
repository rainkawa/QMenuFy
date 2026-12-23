<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\PlatformAccess;
use QMenuFy\Request;
use QMenuFy\Response;
use QMenuFy\RestaurantInput;
use QMenuFy\RestaurantSlug;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

Request::requireMethod('POST');

$adminId = PlatformAccess::requireAdmin();
Auth::verifyCsrf();

$body = Request::json();

$allowed = [
    'owner_name',
    'owner_email',
    'password',
    'restaurant_name',
    'restaurant_email',
    'phone',
    'address',
    'website',
    'plan_id',
];

foreach (array_keys($body) as $key) {
    if (!in_array($key, $allowed, true)) {
        Response::error('Unsupported field.', 422);
    }
}

$ownerName = $body['owner_name'] ?? null;
$ownerEmail = $body['owner_email'] ?? null;
$password = $body['password'] ?? null;

if (!is_string($ownerName)) {
    Response::error('Customer name is required.', 422);
}

$ownerName = trim($ownerName);

if (strlen($ownerName) < 2 || strlen($ownerName) > 120) {
    Response::error('Customer name must be between 2 and 120 bytes.', 422);
}

if (!is_string($ownerEmail)) {
    Response::error('A valid customer email is required.', 422);
}

$ownerEmail = strtolower(trim($ownerEmail));

if (
    strlen($ownerEmail) > 190
    || !filter_var($ownerEmail, FILTER_VALIDATE_EMAIL)
) {
    Response::error('A valid customer email is required.', 422);
}

if (
    !is_string($password)
    || strlen($password) < 12
    || strlen($password) > 72
) {
    Response::error('Password must be between 12 and 72 bytes.', 422);
}

$restaurantData = RestaurantInput::validate([
    'name' => $body['restaurant_name'] ?? null,
    'email' => $body['restaurant_email'] ?? null,
    'phone' => $body['phone'] ?? null,
    'address' => $body['address'] ?? null,
    'website' => $body['website'] ?? null,
]);

$planId = null;

if (isset($body['plan_id']) && $body['plan_id'] !== '') {
    $planId = filter_var(
        $body['plan_id'],
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1]]
    );

    if ($planId === false) {
        Response::error('Invalid package selection.', 422);
    }
}

$db = Database::connection();
$plan = null;

if ($planId !== null) {
    $planCheck = $db->prepare(
        "SELECT id, name
         FROM plans
         WHERE id = :id AND is_active = 1
         LIMIT 1"
    );

    $planCheck->execute(['id' => $planId]);
    $plan = $planCheck->fetch();

    if (!is_array($plan)) {
        Response::error('Selected package is not active.', 422);
    }
}

$passwordHash = password_hash($password, PASSWORD_DEFAULT);

if ($passwordHash === false) {
    Response::error('Could not secure the account password.', 500);
}

$db->beginTransaction();

try {
    $userInsert = $db->prepare(
        "INSERT INTO users (name, email, password_hash)
         VALUES (:name, :email, :password_hash)"
    );

    $userInsert->execute([
        'name' => $ownerName,
        'email' => $ownerEmail,
        'password_hash' => $passwordHash,
    ]);

    $userId = (int) $db->lastInsertId();

    $slug = RestaurantSlug::unique(
        $db,
        $restaurantData['name']
    );

    $restaurantInsert = $db->prepare(
        "INSERT INTO restaurants
            (name, slug, email, phone, address, website)
         VALUES
            (:name, :slug, :email, :phone, :address, :website)"
    );

    $restaurantInsert->execute([
        'name' => $restaurantData['name'],
        'slug' => $slug,
        'email' => $restaurantData['email'] ?? null,
        'phone' => $restaurantData['phone'] ?? null,
        'address' => $restaurantData['address'] ?? null,
        'website' => $restaurantData['website'] ?? null,
    ]);

    $restaurantId = (int) $db->lastInsertId();

    $membership = $db->prepare(
        "INSERT INTO restaurant_users
            (restaurant_id, user_id, role)
         VALUES
            (:restaurant_id, :user_id, 'owner')"
    );

    $membership->execute([
        'restaurant_id' => $restaurantId,
        'user_id' => $userId,
    ]);

    if ($plan !== null) {
        $assignment = $db->prepare(
            "INSERT INTO restaurant_plan_assignments
                (restaurant_id, plan_id, status, starts_at)
             VALUES
                (:restaurant_id, :plan_id, 'active', NOW())"
        );

        $assignment->execute([
            'restaurant_id' => $restaurantId,
            'plan_id' => (int) $plan['id'],
        ]);
    }

    PlatformAccess::log(
        $adminId,
        'Customer and restaurant created',
        $ownerEmail . ' → ' . $restaurantData['name'],
        $restaurantId
    );

    $db->commit();
} catch (\PDOException $exception) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }

    if ($exception->getCode() === '23000') {
        Response::error('An account with this email already exists.', 409);
    }

    throw $exception;
} catch (\Throwable $exception) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }

    throw $exception;
}

Response::success([
    'message' => 'Customer and restaurant created successfully.',
    'user' => [
        'id' => $userId,
        'name' => $ownerName,
        'email' => $ownerEmail,
    ],
    'restaurant' => [
        'id' => $restaurantId,
        'name' => $restaurantData['name'],
        'slug' => $slug,
        'status' => 'active',
    ],
], 201);
