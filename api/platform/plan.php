<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Request;
use QMenuFy\Response;
use QMenuFy\PlatformAccess;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'PATCH') {
    header('Allow: PATCH');
    Response::error('Method not allowed.', 405);
}

$adminId = PlatformAccess::requireAdmin();
Auth::verifyCsrf();

$planId = filter_var(
    $_GET['id'] ?? '',
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($planId === false) {
    Response::error('A valid plan ID is required.', 400);
}

$body = Request::json();

foreach (array_keys($body) as $key) {
    if (!in_array($key, ['price_cents', 'is_active'], true)) {
        Response::error('Unknown plan field: ' . $key, 422);
    }
}

if ($body === []) {
    Response::error('No plan fields provided.', 422);
}

$sets = [];
$params = ['id' => (int) $planId];

if (array_key_exists('price_cents', $body)) {
    $price = filter_var(
        $body['price_cents'],
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 0, 'max_range' => 99999999]]
    );

    if ($price === false) {
        Response::error('Invalid price_cents value.', 422);
    }

    $sets[] = 'price_cents = :price_cents';
    $params['price_cents'] = $price;
}

if (array_key_exists('is_active', $body)) {
    if (!in_array($body['is_active'], [true, false, 0, 1], true)) {
        Response::error('is_active must be a boolean.', 422);
    }

    $sets[] = 'is_active = :is_active';
    $params['is_active'] = (int) $body['is_active'];
}

$db = Database::connection();

$check = $db->prepare(
    "SELECT id, name FROM plans WHERE id = :id LIMIT 1"
);

$check->execute(['id' => (int) $planId]);
$plan = $check->fetch();

if (!is_array($plan)) {
    Response::error('Plan not found.', 404);
}

$update = $db->prepare(
    "UPDATE plans SET " . implode(', ', $sets) . " WHERE id = :id"
);

$update->execute($params);

PlatformAccess::log(
    $adminId,
    'Plan configuration updated',
    $plan['name'] . ' configuration changed.'
);

Response::success([
    'message' => 'Plan updated successfully.',
    'plan_id' => (int) $planId,
]);
