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

$restaurants = $db->query(
    "SELECT
        COUNT(*) AS total,
        SUM(status = 'active') AS active,
        SUM(status = 'inactive') AS inactive,
        SUM(status = 'archived') AS archived
     FROM restaurants"
)->fetch();

$users = $db->query(
    "SELECT COUNT(*) FROM users"
)->fetchColumn();

$products = $db->query(
    "SELECT COUNT(*) FROM products"
)->fetchColumn();

$categories = $db->query(
    "SELECT COUNT(*) FROM categories"
)->fetchColumn();

$plans = $db->query(
    "SELECT COUNT(*) FROM plans WHERE is_active = 1"
)->fetchColumn();

$assignments = $db->query(
    "SELECT COUNT(*)
     FROM restaurant_plan_assignments
     WHERE status = 'active'
       AND (ends_at IS NULL OR ends_at >= NOW())"
)->fetchColumn();

Response::success([
    'dashboard' => [
        'restaurants' => [
            'total' => (int) ($restaurants['total'] ?? 0),
            'active' => (int) ($restaurants['active'] ?? 0),
            'inactive' => (int) ($restaurants['inactive'] ?? 0),
            'archived' => (int) ($restaurants['archived'] ?? 0),
        ],
        'users' => (int) $users,
        'products' => (int) $products,
        'categories' => (int) $categories,
        'active_plans' => (int) $plans,
        'active_assignments' => (int) $assignments,
    ],
]);
