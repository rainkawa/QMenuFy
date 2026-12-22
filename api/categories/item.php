<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Request;
use QMenuFy\Response;
use QMenuFy\RestaurantAccess;
use QMenuFy\CategoryInput;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

$method = $_SERVER['REQUEST_METHOD'] ?? '';
$userId = RestaurantAccess::requireUserId();

$categoryId = filter_var(
    $_GET['id'] ?? '',
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($categoryId === false) {
    Response::error('A valid category ID is required.', 400);
}

$categoryId = (int) $categoryId;
$db = Database::connection();

$find = $db->prepare(
    "SELECT id, restaurant_id, name, sort_order, is_active, created_at, updated_at
     FROM categories
     WHERE id = :id
     LIMIT 1"
);

$find->execute(['id' => $categoryId]);
$category = $find->fetch();

if (!is_array($category)) {
    Response::error('Category not found.', 404);
}

$restaurantId = (int) $category['restaurant_id'];

if ($method === 'GET') {
    RestaurantAccess::requireMembership($restaurantId, $userId);

    $category['id'] = (int) $category['id'];
    $category['restaurant_id'] = $restaurantId;
    $category['sort_order'] = (int) $category['sort_order'];
    $category['is_active'] = (bool) $category['is_active'];

    Response::success(['category' => $category]);
}

if ($method === 'PATCH') {
    Auth::verifyCsrf();

    RestaurantAccess::requireMembership($restaurantId, $userId, true);

    $data = CategoryInput::validate(Request::json(), true);

    if ($data === []) {
        Response::error('No category fields were provided.', 422);
    }

    $sets = [];
    $params = [
        'id' => $categoryId,
        'restaurant_id' => $restaurantId,
    ];

    foreach (['name', 'sort_order', 'is_active'] as $field) {
        if (array_key_exists($field, $data)) {
            $sets[] = $field . ' = :' . $field;

            $params[$field] = $field === 'is_active'
                ? (int) $data[$field]
                : $data[$field];
        }
    }

    $update = $db->prepare(
        "UPDATE categories SET " . implode(', ', $sets) . "
         WHERE id = :id AND restaurant_id = :restaurant_id"
    );

    $update->execute($params);

    $fetch = $db->prepare(
        "SELECT id, restaurant_id, name, sort_order, is_active, created_at, updated_at
         FROM categories
         WHERE id = :id AND restaurant_id = :restaurant_id
         LIMIT 1"
    );

    $fetch->execute([
        'id' => $categoryId,
        'restaurant_id' => $restaurantId,
    ]);

    $updated = $fetch->fetch();

    if (!is_array($updated)) {
        Response::error('Category not found.', 404);
    }

    $updated['id'] = (int) $updated['id'];
    $updated['restaurant_id'] = (int) $updated['restaurant_id'];
    $updated['sort_order'] = (int) $updated['sort_order'];
    $updated['is_active'] = (bool) $updated['is_active'];

    Response::success(['category' => $updated]);
}

if ($method === 'DELETE') {
    Auth::verifyCsrf();

    RestaurantAccess::requireMembership($restaurantId, $userId, true);

    $count = $db->prepare(
        "SELECT COUNT(*)
         FROM products
         WHERE category_id = :category_id
           AND restaurant_id = :restaurant_id"
    );

    $count->execute([
        'category_id' => $categoryId,
        'restaurant_id' => $restaurantId,
    ]);

    if ((int) $count->fetchColumn() > 0) {
        Response::error(
            'This category contains products. Move or remove its products before deleting it.',
            409
        );
    }

    $delete = $db->prepare(
        "DELETE FROM categories
         WHERE id = :id AND restaurant_id = :restaurant_id"
    );

    $delete->execute([
        'id' => $categoryId,
        'restaurant_id' => $restaurantId,
    ]);

    Response::success([
        'message' => 'Category deleted.',
        'category_id' => $categoryId,
    ]);
}

header('Allow: GET, PATCH, DELETE');
Response::error('Method not allowed.', 405);
