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
$db = Database::connection();

if ($method === 'GET') {
    $restaurantId = filter_var(
        $_GET['restaurant_id'] ?? '',
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1]]
    );

    if ($restaurantId === false) {
        Response::error('A valid restaurant_id is required.', 400);
    }

    RestaurantAccess::requireMembership((int) $restaurantId, $userId);

    $stmt = $db->prepare(
        "SELECT id, restaurant_id, name, sort_order, is_active, created_at, updated_at
         FROM categories
         WHERE restaurant_id = :restaurant_id
         ORDER BY sort_order ASC, id ASC"
    );

    $stmt->execute(['restaurant_id' => (int) $restaurantId]);

    $categories = array_map(
        static function (array $category): array {
            $category['id'] = (int) $category['id'];
            $category['restaurant_id'] = (int) $category['restaurant_id'];
            $category['sort_order'] = (int) $category['sort_order'];
            $category['is_active'] = (bool) $category['is_active'];

            return $category;
        },
        $stmt->fetchAll()
    );

    Response::success(['categories' => $categories]);
}

if ($method === 'POST') {
    Auth::verifyCsrf();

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

    unset($body['restaurant_id']);

    $data = CategoryInput::validate($body);

    if (!array_key_exists('sort_order', $data)) {
        $nextOrder = $db->prepare(
            "SELECT COALESCE(MAX(sort_order), -1) + 1
             FROM categories
             WHERE restaurant_id = :restaurant_id"
        );

        $nextOrder->execute(['restaurant_id' => (int) $restaurantId]);

        $data['sort_order'] = (int) $nextOrder->fetchColumn();
    }

    $insert = $db->prepare(
        "INSERT INTO categories
            (restaurant_id, name, sort_order, is_active)
         VALUES
            (:restaurant_id, :name, :sort_order, :is_active)"
    );

    $insert->execute([
        'restaurant_id' => (int) $restaurantId,
        'name' => $data['name'],
        'sort_order' => $data['sort_order'],
        'is_active' => array_key_exists('is_active', $data)
            ? (int) $data['is_active']
            : 1,
    ]);

    $categoryId = (int) $db->lastInsertId();

    Response::success([
        'category' => [
            'id' => $categoryId,
            'restaurant_id' => (int) $restaurantId,
            'name' => $data['name'],
            'sort_order' => $data['sort_order'],
            'is_active' => $data['is_active'] ?? true,
        ],
    ], 201);
}

header('Allow: GET, POST');
Response::error('Method not allowed.', 405);
