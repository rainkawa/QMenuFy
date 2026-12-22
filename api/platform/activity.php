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

$limit = filter_var(
    $_GET['limit'] ?? 100,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1, 'max_range' => 300]]
);

if ($limit === false) {
    Response::error('Limit must be between 1 and 300.', 422);
}

$stmt = Database::connection()->prepare(
    "SELECT
        l.id,
        l.action,
        l.details,
        l.restaurant_id,
        l.created_at,
        u.name AS actor_name,
        u.email AS actor_email,
        r.name AS restaurant_name
     FROM platform_activity_logs l
     LEFT JOIN users u ON u.id = l.actor_user_id
     LEFT JOIN restaurants r ON r.id = l.restaurant_id
     ORDER BY l.created_at DESC, l.id DESC
     LIMIT :limit"
);

$stmt->bindValue(':limit', (int) $limit, PDO::PARAM_INT);
$stmt->execute();

Response::success([
    'activity' => $stmt->fetchAll(),
]);
