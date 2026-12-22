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

$restaurantId = filter_var(
    $_GET['id'] ?? '',
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($restaurantId === false) {
    Response::error('A valid restaurant ID is required.', 400);
}

$body = Request::json();

$allowed = ['status', 'plan_id'];

foreach (array_keys($body) as $key) {
    if (!in_array($key, $allowed, true)) {
        Response::error('Unknown field: ' . $key, 422);
    }
}

if ($body === []) {
    Response::error('No update fields provided.', 422);
}

$db = Database::connection();

$check = $db->prepare(
    "SELECT id, name, status
     FROM restaurants
     WHERE id = :id
     LIMIT 1"
);

$check->execute(['id' => (int) $restaurantId]);
$restaurant = $check->fetch();

if (!is_array($restaurant)) {
    Response::error('Restaurant not found.', 404);
}

$db->beginTransaction();

try {
    if (array_key_exists('status', $body)) {
        $status = $body['status'];

        if (!in_array($status, ['active', 'inactive', 'archived'], true)) {
            Response::error('Invalid restaurant status.', 422);
        }

        $update = $db->prepare(
            "UPDATE restaurants SET status = :status WHERE id = :id"
        );

        $update->execute([
            'status' => $status,
            'id' => (int) $restaurantId,
        ]);

        PlatformAccess::log(
            $adminId,
            'Restaurant status changed',
            $restaurant['name'] . ' → ' . $status,
            (int) $restaurantId
        );
    }

    if (array_key_exists('plan_id', $body)) {
        $planId = filter_var(
            $body['plan_id'],
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1]]
        );

        if ($planId === false) {
            Response::error('A valid plan_id is required.', 422);
        }

        $planCheck = $db->prepare(
            "SELECT id, name
             FROM plans
             WHERE id = :id AND is_active = 1
             LIMIT 1"
        );

        $planCheck->execute(['id' => (int) $planId]);
        $plan = $planCheck->fetch();

        if (!is_array($plan)) {
            Response::error('Active plan not found.', 422);
        }

        $expire = $db->prepare(
            "UPDATE restaurant_plan_assignments
             SET status = 'replaced', ends_at = NOW()
             WHERE restaurant_id = :restaurant_id
               AND status = 'active'"
        );

        $expire->execute([
            'restaurant_id' => (int) $restaurantId,
        ]);

        $assign = $db->prepare(
            "INSERT INTO restaurant_plan_assignments
                (restaurant_id, plan_id, status, starts_at)
             VALUES
                (:restaurant_id, :plan_id, 'active', NOW())"
        );

        $assign->execute([
            'restaurant_id' => (int) $restaurantId,
            'plan_id' => (int) $planId,
        ]);

        PlatformAccess::log(
            $adminId,
            'Restaurant plan assigned',
            $restaurant['name'] . ' → ' . $plan['name'],
            (int) $restaurantId
        );
    }

    $db->commit();
} catch (Throwable $exception) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }

    throw $exception;
}

Response::success([
    'message' => 'Restaurant updated successfully.',
    'restaurant_id' => (int) $restaurantId,
]);
