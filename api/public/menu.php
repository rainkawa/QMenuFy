<?php

declare(strict_types=1);

use QMenuFy\Database;
use QMenuFy\Response;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET');
    Response::error('Method not allowed.', 405);
}

$slug = strtolower(trim((string) ($_GET['slug'] ?? '')));

if (
    $slug === ''
    || strlen($slug) > 100
    || !preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $slug)
) {
    Response::error('A valid restaurant slug is required.', 400);
}

$db = Database::connection();

$restaurantStmt = $db->prepare(
    "SELECT id, name, slug, description, phone, address, website, status
     FROM restaurants
     WHERE slug = :slug
     LIMIT 1"
);

$restaurantStmt->execute(['slug' => $slug]);
$restaurant = $restaurantStmt->fetch();

if (!is_array($restaurant) || $restaurant['status'] !== 'active') {
    Response::error('Restaurant menu is unavailable.', 404);
}

$restaurantId = (int) $restaurant['id'];

$categoryStmt = $db->prepare(
    "SELECT id, name, sort_order
     FROM categories
     WHERE restaurant_id = :restaurant_id
       AND is_active = 1
     ORDER BY sort_order ASC, id ASC"
);

$categoryStmt->execute(['restaurant_id' => $restaurantId]);

$categories = array_map(
    static function (array $category): array {
        return [
            'id' => (int) $category['id'],
            'name' => $category['name'],
            'sort_order' => (int) $category['sort_order'],
        ];
    },
    $categoryStmt->fetchAll()
);

$productStmt = $db->prepare(
    "SELECT p.id, p.category_id, p.name, p.description,
            p.price, p.image_url, p.sort_order
     FROM products p
     INNER JOIN categories c
        ON c.id = p.category_id
       AND c.restaurant_id = p.restaurant_id
     WHERE p.restaurant_id = :restaurant_id
       AND p.is_available = 1
       AND c.is_active = 1
     ORDER BY c.sort_order ASC, p.sort_order ASC, p.id ASC"
);

$productStmt->execute(['restaurant_id' => $restaurantId]);
$products = $productStmt->fetchAll();

$translationStmt = $db->prepare(
    "SELECT pt.product_id, pt.locale, pt.description
     FROM product_translations pt
     INNER JOIN products p ON p.id = pt.product_id
     INNER JOIN categories c
        ON c.id = p.category_id
       AND c.restaurant_id = p.restaurant_id
     WHERE p.restaurant_id = :restaurant_id
       AND p.is_available = 1
       AND c.is_active = 1"
);

$translationStmt->execute(['restaurant_id' => $restaurantId]);

$translations = [];

foreach ($translationStmt->fetchAll() as $translation) {
    $productId = (int) $translation['product_id'];
    $translations[$productId][$translation['locale']] =
        $translation['description'];
}

$products = array_map(
    static function (array $product) use ($translations): array {
        $id = (int) $product['id'];

        return [
            'id' => $id,
            'category_id' => (int) $product['category_id'],
            'name' => $product['name'],
            'description' => $product['description'],
            'translations' => $translations[$id] ?? [],
            'price' => (string) $product['price'],
            'image_url' => $product['image_url'],
            'sort_order' => (int) $product['sort_order'],
        ];
    },
    $products
);

Response::publicSuccess([
    'restaurant' => [
        'id' => $restaurantId,
        'name' => $restaurant['name'],
        'slug' => $restaurant['slug'],
        'description' => $restaurant['description'],
        'phone' => $restaurant['phone'],
        'address' => $restaurant['address'],
        'website' => $restaurant['website'],
    ],
    'categories' => $categories,
    'products' => $products,
]);
