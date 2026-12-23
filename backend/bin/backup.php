<?php

declare(strict_types=1);

use QMenuFy\Database;
use QMenuFy\DatabaseBackup;

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI access only.\n");
}

require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/src/DatabaseBackup.php';

try {
    $path = DatabaseBackup::create(Database::connection());

    echo "Backup created: {$path}\n";
    echo 'File size: ' . number_format(filesize($path)) . " bytes\n";
} catch (Throwable $exception) {
    fwrite(STDERR, "Backup failed: {$exception->getMessage()}\n");
    exit(1);
}
