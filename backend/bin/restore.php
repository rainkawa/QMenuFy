<?php

declare(strict_types=1);

use QMenuFy\Database;
use QMenuFy\DatabaseBackup;

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI access only.\n");
}

$file = $argv[1] ?? '';
$confirmed = in_array('--confirm-restore', $argv, true);

if ($file === '' || !$confirmed) {
    fwrite(
        STDERR,
        "DANGER: Restore replaces the current database contents.\n"
        . "Usage: php backend/bin/restore.php <backup-file> --confirm-restore\n"
        . "A compatible database schema is required.\n"
    );
    exit(2);
}

require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/src/DatabaseBackup.php';

try {
    $db = Database::connection();

    echo "Validating backup before restore...\n";

    $result = DatabaseBackup::restore($db, $file);

    echo "Database restore completed successfully.\n";
    echo 'Tables restored: ' . count($result['tables']) . "\n";

    foreach ($result['counts'] as $table => $count) {
        echo "[RESTORED] {$table}: {$count} rows\n";
    }
} catch (Throwable $exception) {
    fwrite(STDERR, "Restore failed: {$exception->getMessage()}\n");
    exit(1);
}
