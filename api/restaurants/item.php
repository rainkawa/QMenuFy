<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Request;
use QMenuFy\Response;
use QMenuFy\RestaurantAccess;
use QMenuFy\RestaurantInput;
use QMenuFy\RestaurantSlug;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

$method = $_SERVER['REQUEST_METHOD'] ?? '';
$userId = RestaurantAccess::requireUserId();

$rawId = $_GET['id'] ?? '';
$restaurantId = filter_var(
    $rawId,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($restaurantId === false) {
    Response::error('A valid restaurant ID is required.', 400);
}

$restaurantId = (int) $restaurantId;
$db = Database::connection();

if ($method === 'GET') {
    RestaurantAccess::requireMembership($restaurantId, $userId);

    $stmt = $db->prepare(
        "SELECT
            r.id, r.name, r.slug, r.description,
            r.email, r.phone, r.address, r.website,
            r.status, ru.role, r.created_at, r.updated_at
         FROM restaurants r
         INNER JOIN restaurant_users ru
            ON ru.restaurant_id = r.id
         WHERE r.id = :restaurant_id
           AND ru.user_id = :user_id
         LIMIT 1"
    );

    $stmt->execute([
        'restaurant_id' => $restaurantId,
        'user_id' => $userId,
    ]);

    $restaurant = $stmt->fetch();

    if (!is_array($restaurant)) {
        Response::error('Restaurant not found.', 404);
    }

    Response::success(['restaurant' => $restaurant]);
}

if ($method === 'PATCH') {
    Auth::verifyCsrf();
    RestaurantAccess::requireMembership($restaurantId, $userId, true);

    $data = RestaurantInput::validate(Request::json(), true);

    if ($data === []) {
        Response::error('No restaurant fields were provided.', 422);
    }

    $exists = $db->prepare(
        "SELECT id FROM restaurants WHERE id = :id LIMIT 1"
    );
    $exists->execute(['id' => $restaurantId]);

    if (!$exists->fetchColumn()) {
        Response::error('Restaurant not found.', 404);
    }

    if (array_key_exists('slug', $data)) {
        $data['slug'] = RestaurantSlug::unique(
            $db,
            $data['slug'],
            $restaurantId
        );
    }

    $allowed = [
        'name', 'slug', 'description', 'email',
        'phone', 'address', 'website', 'status',
    ];

    $sets = [];
    $params = ['id' => $restaurantId];

    foreach ($allowed as $field) {
        if (array_key_exists($field, $data)) {
            $sets[] = $field . ' = :' . $field;
            $params[$field] = $data[$field];
        }
    }

    $update = $db->prepare(
        "UPDATE restaurants SET "
        . implode(', ', $sets)
        . " WHERE id = :id"
    );
    $update->execute($params);

    $fetch = $db->prepare(
        "SELECT
            id, name, slug, description, email, phone,
            address, website, status, created_at, updated_at
         FROM restaurants
         WHERE id = :id LIMIT 1"
    );
    $fetch->execute(['id' => $restaurantId]);

    Response::success([
        'restaurant' => $fetch->fetch(),
    ]);
}

if ($method === 'DELETE') {
    Auth::verifyCsrf();
    RestaurantAccess::requireMembership($restaurantId, $userId, true);

    $archive = $db->prepare(
        "UPDATE restaurants
         SET status = 'archived'
         WHERE id = :id"
    );

    $archive->execute(['id' => $restaurantId]);

    Response::success([
        'message' => 'Restaurant archived. Its data has been preserved.',
    ]);
}

header('Allow: GET, PATCH, DELETE');
Response::error('Method not allowed.', 405);
