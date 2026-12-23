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

$productId = filter_var(
    $_GET['id'] ?? '',
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($productId === false) {
    Response::error('A valid product ID is required.', 400);
}

$productId = (int) $productId;
$db = Database::connection();

$find = $db->prepare(
    "SELECT id, restaurant_id, category_id, name, description,
            price, image_url, sort_order, is_available,
            created_at, updated_at
     FROM products
     WHERE id = :id
     LIMIT 1"
);

$find->execute(['id' => $productId]);
$product = $find->fetch();

if (!is_array($product)) {
    Response::error('Product not found.', 404);
}

$restaurantId = (int) $product['restaurant_id'];

if ($method === 'GET') {
    RestaurantAccess::requireMembership($restaurantId, $userId);

    $translationStmt = $db->prepare(
        "SELECT locale, description
         FROM product_translations
         WHERE product_id = :product_id"
    );

    $translationStmt->execute(['product_id' => $productId]);

    $translations = [];

    foreach ($translationStmt->fetchAll() as $translation) {
        $translations[$translation['locale']] = $translation['description'];
    }

    $product['id'] = (int) $product['id'];
    $product['restaurant_id'] = $restaurantId;
    $product['category_id'] = (int) $product['category_id'];
    $product['sort_order'] = (int) $product['sort_order'];
    $product['is_available'] = (bool) $product['is_available'];
    $product['price'] = (string) $product['price'];
    $product['translations'] = $translations;

    Response::success(['product' => $product]);
}

if ($method === 'PATCH') {
    Auth::verifyCsrf();

    RestaurantAccess::requireMembership($restaurantId, $userId, true);

    $data = ProductInput::validate(Request::json(), true);

    if ($data === []) {
        Response::error('No product fields were provided.', 422);
    }

    if (isset($data['category_id'])) {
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
    }

    $db->beginTransaction();

    try {
        $fields = [
            'category_id',
            'name',
            'description',
            'price',
            'image_url',
            'sort_order',
            'is_available',
        ];

        $sets = [];
        $params = [
            'id' => $productId,
            'restaurant_id' => $restaurantId,
        ];

        foreach ($fields as $field) {
            if (!array_key_exists($field, $data)) {
                continue;
            }

            $sets[] = $field . ' = :' . $field;

            $params[$field] = $field === 'is_available'
                ? (int) $data[$field]
                : $data[$field];
        }

        if ($sets !== []) {
            $update = $db->prepare(
                "UPDATE products SET " . implode(', ', $sets) . "
                 WHERE id = :id AND restaurant_id = :restaurant_id"
            );

            $update->execute($params);
        }

        if (array_key_exists('translations', $data)) {
            $deleteTranslations = $db->prepare(
                "DELETE FROM product_translations
                 WHERE product_id = :product_id"
            );
            $deleteTranslations->execute(['product_id' => $productId]);

            if ($data['translations'] !== []) {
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
        }

        $db->commit();
    } catch (Throwable $exception) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        throw $exception;
    }

    $fetch = $db->prepare(
        "SELECT id, restaurant_id, category_id, name, description,
                price, image_url, sort_order, is_available,
                created_at, updated_at
         FROM products
         WHERE id = :id AND restaurant_id = :restaurant_id
         LIMIT 1"
    );

    $fetch->execute([
        'id' => $productId,
        'restaurant_id' => $restaurantId,
    ]);

    $updated = $fetch->fetch();

    $translationStmt = $db->prepare(
        "SELECT locale, description
         FROM product_translations
         WHERE product_id = :product_id"
    );

    $translationStmt->execute(['product_id' => $productId]);

    $translations = [];

    foreach ($translationStmt->fetchAll() as $translation) {
        $translations[$translation['locale']] = $translation['description'];
    }

    $updated['id'] = (int) $updated['id'];
    $updated['restaurant_id'] = (int) $updated['restaurant_id'];
    $updated['category_id'] = (int) $updated['category_id'];
    $updated['sort_order'] = (int) $updated['sort_order'];
    $updated['is_available'] = (bool) $updated['is_available'];
    $updated['price'] = (string) $updated['price'];
    $updated['translations'] = $translations;

    Response::success(['product' => $updated]);
}

if ($method === 'DELETE') {
    Auth::verifyCsrf();

    RestaurantAccess::requireMembership($restaurantId, $userId, true);

    $delete = $db->prepare(
        "DELETE FROM products
         WHERE id = :id AND restaurant_id = :restaurant_id"
    );

    $delete->execute([
        'id' => $productId,
        'restaurant_id' => $restaurantId,
    ]);

    Response::success([
        'message' => 'Product deleted.',
        'product_id' => $productId,
    ]);
}

header('Allow: GET, PATCH, DELETE');
Response::error('Method not allowed.', 405);
