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
$db = Database::connection();

if ($method === 'GET') {
    $stmt = $db->prepare(
        "SELECT
            r.id, r.name, r.slug, r.description,
            r.email, r.phone, r.address, r.website,
            r.status, ru.role, r.created_at, r.updated_at
         FROM restaurants r
         INNER JOIN restaurant_users ru
            ON ru.restaurant_id = r.id
         WHERE ru.user_id = :user_id
         ORDER BY r.created_at DESC, r.id DESC"
    );

    $stmt->execute(['user_id' => $userId]);

    Response::success([
        'restaurants' => $stmt->fetchAll(),
    ]);
}

if ($method === 'POST') {
    Auth::verifyCsrf();

    $data = RestaurantInput::validate(Request::json());
    $name = $data['name'];
    $slug = RestaurantSlug::unique(
        $db,
        $data['slug'] ?? $name
    );

    $db->beginTransaction();

    try {
        $insert = $db->prepare(
            "INSERT INTO restaurants
                (name, slug, description, email, phone, address, website)
             VALUES
                (:name, :slug, :description, :email, :phone, :address, :website)"
        );

        $insert->execute([
            'name' => $name,
            'slug' => $slug,
            'description' => $data['description'] ?? null,
            'email' => $data['email'] ?? null,
            'phone' => $data['phone'] ?? null,
            'address' => $data['address'] ?? null,
            'website' => $data['website'] ?? null,
        ]);

        $restaurantId = (int) $db->lastInsertId();

        $membership = $db->prepare(
            "INSERT INTO restaurant_users
                (restaurant_id, user_id, role)
             VALUES
                (:restaurant_id, :user_id, 'owner')"
        );

        $membership->execute([
            'restaurant_id' => $restaurantId,
            'user_id' => $userId,
        ]);

        $db->commit();
    } catch (Throwable $exception) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        throw $exception;
    }

    Response::success([
        'restaurant' => [
            'id' => $restaurantId,
            'name' => $name,
            'slug' => $slug,
            'description' => $data['description'] ?? null,
            'email' => $data['email'] ?? null,
            'phone' => $data['phone'] ?? null,
            'address' => $data['address'] ?? null,
            'website' => $data['website'] ?? null,
            'status' => 'active',
            'role' => 'owner',
        ],
    ], 201);
}

header('Allow: GET, POST');
Response::error('Method not allowed.', 405);
