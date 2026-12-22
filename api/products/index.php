<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Request;
use QMenuFy\Response;
use QMenuFy\RestaurantAccess;
use QMenuFy\ProductInput;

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

    $restaurantId = (int) $restaurantId;
    RestaurantAccess::requireMembership($restaurantId, $userId);

    $sql = "SELECT id, restaurant_id, category_id, name, description,
                   price, image_url, sort_order, is_available,
                   created_at, updated_at
            FROM products
            WHERE restaurant_id = :restaurant_id";

    $params = ['restaurant_id' => $restaurantId];

    if (isset($_GET['category_id'])) {
        $categoryId = filter_var(
            $_GET['category_id'],
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1]]
        );

        if ($categoryId === false) {
            Response::error('Invalid category_id.', 400);
        }

        $sql .= ' AND category_id = :category_id';
        $params['category_id'] = (int) $categoryId;
    }

    $sql .= ' ORDER BY sort_order ASC, id ASC';

    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    $products = $stmt->fetchAll();

    $translationStmt = $db->prepare(
        "SELECT pt.product_id, pt.locale, pt.description
         FROM product_translations pt
         INNER JOIN products p ON p.id = pt.product_id
         WHERE p.restaurant_id = :restaurant_id
         ORDER BY pt.locale ASC"
    );

    $translationStmt->execute(['restaurant_id' => $restaurantId]);

    $translations = [];

    foreach ($translationStmt->fetchAll() as $translation) {
        $productId = (int) $translation['product_id'];
        $translations[$productId][$translation['locale']] =
            $translation['description'];
    }

    foreach ($products as &$product) {
        $product['id'] = (int) $product['id'];
        $product['restaurant_id'] = (int) $product['restaurant_id'];
        $product['category_id'] = (int) $product['category_id'];
        $product['sort_order'] = (int) $product['sort_order'];
        $product['is_available'] = (bool) $product['is_available'];
        $product['price'] = (string) $product['price'];
        $product['translations'] = $translations[$product['id']] ?? [];
    }

    unset($product);

    Response::success(['products' => $products]);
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

    $restaurantId = (int) $restaurantId;

    RestaurantAccess::requireMembership($restaurantId, $userId, true);

    unset($body['restaurant_id']);

    $data = ProductInput::validate($body);

    $categoryCheck = $db->prepare(
        "SELECT id FROM categories
         WHERE id = :category_id
           AND restaurant_id = :restaurant_id
         LIMIT 1"
    );

    $categoryCheck->execute([
        'category_id' => $data['category_id'],
        'restaurant_id' => $restaurantId,
    ]);

    if (!$categoryCheck->fetchColumn()) {
        Response::error('Category not found in this restaurant.', 422);
    }

    if (!array_key_exists('sort_order', $data)) {
        $orderStmt = $db->prepare(
            "SELECT COALESCE(MAX(sort_order), -1) + 1
             FROM products
             WHERE restaurant_id = :restaurant_id
               AND category_id = :category_id"
        );

        $orderStmt->execute([
            'restaurant_id' => $restaurantId,
            'category_id' => $data['category_id'],
        ]);

        $data['sort_order'] = (int) $orderStmt->fetchColumn();
    }

    $db->beginTransaction();

    try {
        $insert = $db->prepare(
            "INSERT INTO products
                (restaurant_id, category_id, name, description, price,
                 image_url, sort_order, is_available)
             VALUES
                (:restaurant_id, :category_id, :name, :description, :price,
                 :image_url, :sort_order, :is_available)"
        );

        $insert->execute([
            'restaurant_id' => $restaurantId,
            'category_id' => $data['category_id'],
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'price' => $data['price'],
            'image_url' => $data['image_url'] ?? null,
            'sort_order' => $data['sort_order'],
            'is_available' => (int) ($data['is_available'] ?? true),
        ]);

        $productId = (int) $db->lastInsertId();

        if (!empty($data['translations'])) {
            $translationInsert = $db->prepare(
                "INSERT INTO product_translations
                    (product_id, locale, description)
                 VALUES
                    (:product_id, :locale, :description)"
            );

            foreach ($data['translations'] as $locale => $description) {
                $translationInsert->execute([
                    'product_id' => $productId,
                    'locale' => $locale,
                    'description' => $description,
                ]);
            }
        }

        $db->commit();
    } catch (Throwable $exception) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        throw $exception;
    }

    Response::success([
        'product' => [
            'id' => $productId,
            'restaurant_id' => $restaurantId,
            'category_id' => $data['category_id'],
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'price' => $data['price'],
            'image_url' => $data['image_url'] ?? null,
            'sort_order' => $data['sort_order'],
            'is_available' => $data['is_available'] ?? true,
            'translations' => $data['translations'] ?? [],
        ],
    ], 201);
}

header('Allow: GET, POST');
Response::error('Method not allowed.', 405);
