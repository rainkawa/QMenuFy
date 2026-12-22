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

$stmt = Database::connection()->query(
    "SELECT
        p.id,
        p.code,
        p.name,
        p.price_cents,
        p.currency,
        p.is_active,
        p.created_at,
        p.updated_at,
        (
            SELECT COUNT(*)
            FROM restaurant_plan_assignments a
            WHERE a.plan_id = p.id
              AND a.status = 'active'
              AND (a.ends_at IS NULL OR a.ends_at >= NOW())
        ) AS active_restaurants
     FROM plans p
     ORDER BY p.id ASC"
);

Response::success([
    'plans' => $stmt->fetchAll(),
]);
