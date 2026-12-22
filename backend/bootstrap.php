<?php

declare(strict_types=1);

use QMenuFy\Response;

define('QMENUFY_VERSION', '0.7.10');

date_default_timezone_set('UTC');

\QMenuFy\Security::sendHeaders();

error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');

require_once __DIR__ . '/src/Security.php';
require_once __DIR__ . '/src/Response.php';
require_once __DIR__ . '/src/Database.php';
require_once __DIR__ . '/src/Request.php';
require_once __DIR__ . '/src/Auth.php';
require_once __DIR__ . '/src/RestaurantAccess.php';
require_once __DIR__ . '/src/RestaurantInput.php';
require_once __DIR__ . '/src/RestaurantSlug.php';
require_once __DIR__ . '/src/CategoryInput.php';
require_once __DIR__ . '/src/ProductInput.php';
require_once __DIR__ . '/src/PlatformAccess.php';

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
