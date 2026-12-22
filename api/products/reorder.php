<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Request;
use QMenuFy\Response;
use QMenuFy\RestaurantAccess;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

Request::requireMethod('POST');
Auth::verifyCsrf();

$userId = RestaurantAccess::requireUserId();
$body = Request::json();

$restaurantId = filter_var(
    $body['restaurant_id'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($restaurantId === false) {
    Response::error('A valid restaurant_id is required.', 422);
}

RestaurantAccess::requireMembership((int) $restaurantId, $userId, true);

$productIds = $body['product_ids'] ?? null;

if (
    !is_array($productIds)
    || !array_is_list($productIds)
    || count($productIds) > 500
) {
    Response::error('product_ids must be a list containing up to 500 IDs.', 422);
}

$cleanIds = [];

foreach ($productIds as $id) {
    $validId = filter_var(
        $id,
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1]]
    );

    if ($validId === false) {
        Response::error('Every product ID must be a positive integer.', 422);
    }

    $cleanIds[] = (int) $validId;
}

if (count($cleanIds) !== count(array_unique($cleanIds))) {
    Response::error('Duplicate product IDs are not allowed.', 422);
}

$db = Database::connection();

$check = $db->prepare(
    "SELECT id FROM products
     WHERE restaurant_id = :restaurant_id"
);

$check->execute(['restaurant_id' => (int) $restaurantId]);

$existingIds = array_map('intval', $check->fetchAll(PDO::FETCH_COLUMN));

if (
    count($cleanIds) !== count($existingIds)
    || array_diff($cleanIds, $existingIds) !== []
) {
    Response::error(
        'The product list must contain every product in this restaurant exactly once.',
        422
    );
}

$db->beginTransaction();

try {
    $update = $db->prepare(
        "UPDATE products
         SET sort_order = :sort_order
         WHERE id = :id AND restaurant_id = :restaurant_id"
    );

    foreach ($cleanIds as $position => $id) {
        $update->execute([
            'sort_order' => $position,
            'id' => $id,
            'restaurant_id' => (int) $restaurantId,
        ]);
    }

    $db->commit();
} catch (Throwable $exception) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }

    throw $exception;
}

Response::success([
    'message' => 'Product order updated.',
    'count' => count($cleanIds),
]);
