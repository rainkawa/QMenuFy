<?php

declare(strict_types=1);

use QMenuFy\Database;
use QMenuFy\Response;
use QMenuFy\PlatformAccess;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET');
    Response::error('Method not allowed.', 405);
}

PlatformAccess::requireAdmin();

$db = Database::connection();

$stmt = $db->query(
    "SELECT
        r.id,
        r.name,
        r.slug,
        r.description,
        r.email,
        r.phone,
        r.address,
        r.website,
        r.status,
        r.created_at,
        r.updated_at,
        (
            SELECT u.email
            FROM restaurant_users ru
            INNER JOIN users u ON u.id = ru.user_id
            WHERE ru.restaurant_id = r.id
              AND ru.role = 'owner'
            ORDER BY ru.id ASC
            LIMIT 1
        ) AS owner_email,
        (
            SELECT u.id
            FROM restaurant_users ru
            INNER JOIN users u ON u.id = ru.user_id
            WHERE ru.restaurant_id = r.id
              AND ru.role = 'owner'
            ORDER BY ru.id ASC
            LIMIT 1
        ) AS owner_user_id,
        (
            SELECT u.name
            FROM restaurant_users ru
            INNER JOIN users u ON u.id = ru.user_id
            WHERE ru.restaurant_id = r.id
              AND ru.role = 'owner'
            ORDER BY ru.id ASC
            LIMIT 1
        ) AS owner_name,
        (
            SELECT u.status
            FROM restaurant_users ru
            INNER JOIN users u ON u.id = ru.user_id
            WHERE ru.restaurant_id = r.id
              AND ru.role = 'owner'
            ORDER BY ru.id ASC
            LIMIT 1
        ) AS owner_status,
        (
            SELECT p.id
            FROM restaurant_plan_assignments a
            INNER JOIN plans p ON p.id = a.plan_id
            WHERE a.restaurant_id = r.id
              AND a.status = 'active'
              AND (a.ends_at IS NULL OR a.ends_at >= NOW())
            ORDER BY a.starts_at DESC, a.id DESC
            LIMIT 1
        ) AS plan_id,
        (
            SELECT p.name
            FROM restaurant_plan_assignments a
            INNER JOIN plans p ON p.id = a.plan_id
            WHERE a.restaurant_id = r.id
              AND a.status = 'active'
              AND (a.ends_at IS NULL OR a.ends_at >= NOW())
            ORDER BY a.starts_at DESC, a.id DESC
            LIMIT 1
        ) AS plan_name
     FROM restaurants r
     ORDER BY r.created_at DESC, r.id DESC"
);

Response::success([
    'restaurants' => $stmt->fetchAll(),
]);
