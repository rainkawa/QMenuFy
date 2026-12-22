<?php

declare(strict_types=1);

use QMenuFy\Response;

define('QMENUFY_VERSION', '0.7.1');

date_default_timezone_set('UTC');

error_reporting(E_ALL);

/*
 * Do not expose PHP errors to API visitors.
 * Errors remain available through the server error log.
 */
ini_set('display_errors', '0');
ini_set('log_errors', '1');

require_once __DIR__ . '/src/Response.php';
require_once __DIR__ . '/src/Database.php';

/*
 * Keep API errors in a consistent JSON format.
 */
set_exception_handler(
    static function (Throwable $exception): void {
        error_log(
            '[QMenuFy] ' . $exception::class . ': '
            . $exception->getMessage()
        );

        Response::error(
            'An internal server error occurred.',
            500
        );
    }
);
