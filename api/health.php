<?php

declare(strict_types=1);

use QMenuFy\Database;
use QMenuFy\Response;

require_once dirname(__DIR__) . '/backend/bootstrap.php';

$databaseStatus = 'not_configured';

if (Database::isConfigured()) {
    try {
        Database::connection()
            ->query('SELECT 1')
            ->fetchColumn();

        $databaseStatus = 'connected';
    } catch (Throwable $exception) {
        error_log(
            '[QMenuFy Health] ' . $exception::class . ': '
            . $exception->getMessage()
        );

        Response::json([
            'success' => false,
            'data' => [
                'application' => 'QMenuFy',
                'version' => QMENUFY_VERSION,
                'status' => 'degraded',
                'database' => 'unavailable',
            ],
        ], 503);
    }
}

Response::success([
    'application' => 'QMenuFy',
    'version' => QMENUFY_VERSION,
    'status' => 'operational',
    'database' => $databaseStatus,
    'timestamp' => gmdate('c'),
]);
