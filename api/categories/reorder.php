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

if (
    !isset($body['category_ids'])
    || !is_array($body['category_ids'])
    || !array_is_list($body['category_ids'])
) {
    Response::error('category_ids must be an ordered array of category IDs.', 422);
}

$categoryIds = $body['category_ids'];

if (count($categoryIds) > 500) {
    Response::error('A maximum of 500 categories can be reordered at once.', 422);
}

$normalizedIds = [];

foreach ($categoryIds as $id) {
    if (!is_int($id) || $id < 1) {
        Response::error('Every category ID must be a positive integer.', 422);
    }

    $normalizedIds[] = $id;
}

if (count($normalizedIds) !== count(array_unique($normalizedIds))) {
    Response::error('Duplicate category IDs are not allowed.', 422);
}

$restaurantId = (int) $restaurantId;

RestaurantAccess::requireMembership($restaurantId, $userId, true);

$db = Database::connection();

if ($normalizedIds !== []) {
    $placeholders = implode(',', array_fill(0, count($normalizedIds), '?'));

    $select = $db->prepare(
        "SELECT id FROM categories
         WHERE restaurant_id = ?
           AND id IN ($placeholders)"
    );

    $select->execute(array_merge([$restaurantId], $normalizedIds));

    $foundIds = array_map('intval', $select->fetchAll(PDO::FETCH_COLUMN));

    sort($foundIds);

    $expectedIds = $normalizedIds;
    sort($expectedIds);

    if ($foundIds !== $expectedIds) {
        Response::error(
            'The category list must contain only categories belonging to this restaurant.',
            422
        );
    }
}

$db->beginTransaction();

try {
    $update = $db->prepare(
        "UPDATE categories
         SET sort_order = :sort_order
         WHERE id = :id AND restaurant_id = :restaurant_id"
    );

    foreach ($normalizedIds as $position => $id) {
        $update->execute([
            'sort_order' => $position,
            'id' => $id,
            'restaurant_id' => $restaurantId,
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
    'message' => 'Category order updated.',
    'category_ids' => $normalizedIds,
]);
