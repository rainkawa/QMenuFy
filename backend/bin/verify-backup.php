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

$file = $argv[1] ?? '';

if ($file === '') {
    fwrite(
        STDERR,
        "Usage: php backend/bin/verify-backup.php <backup-file>\n"
    );
    exit(2);
}

try {
    $result = DatabaseBackup::verify(Database::connection(), $file);

    echo "Backup verification successful.\n";
    echo 'Created at: ' . ($result['created_at'] ?? 'unknown') . "\n";
    echo 'Tables verified: ' . count($result['tables']) . "\n";

    foreach ($result['counts'] as $table => $count) {
        echo "[PASS] {$table}: {$count} rows\n";
    }
} catch (Throwable $exception) {
    fwrite(STDERR, "Backup verification failed: {$exception->getMessage()}\n");
    exit(1);
}
