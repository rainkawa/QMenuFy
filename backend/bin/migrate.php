<?php

declare(strict_types=1);

use QMenuFy\Database;

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI access only.\n");
}

require_once dirname(__DIR__) . '/bootstrap.php';

try {
    $db = Database::connection();

    $lock = $db->query(
        "SELECT GET_LOCK('qmenufy_schema_migrations', 10)"
    )->fetchColumn();

    if ((int) $lock !== 1) {
        throw new RuntimeException(
            'Could not acquire the migration lock.'
        );
    }

    try {
        $db->exec(
            "CREATE TABLE IF NOT EXISTS schema_migrations (
                migration VARCHAR(190) NOT NULL PRIMARY KEY,
                applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
        );

        $applied = $db->query(
            "SELECT migration FROM schema_migrations"
        )->fetchAll(PDO::FETCH_COLUMN);

        $migrationFiles = glob(
            dirname(__DIR__) . '/migrations/*.php'
        );

        sort($migrationFiles, SORT_STRING);

        foreach ($migrationFiles as $file) {
            $name = basename($file);

            if (in_array($name, $applied, true)) {
                echo "[SKIP] {$name}\n";
                continue;
            }

            $migration = require $file;

            if (!is_callable($migration)) {
                throw new RuntimeException(
                    "Invalid migration file: {$name}"
                );
            }

            $migration($db);

            $insert = $db->prepare(
                "INSERT INTO schema_migrations (migration)
                 VALUES (:migration)"
            );

            $insert->execute([
                'migration' => $name,
            ]);

            echo "[OK] {$name}\n";
        }

        echo "Database migrations completed.\n";
    } finally {
        $db->query(
            "SELECT RELEASE_LOCK('qmenufy_schema_migrations')"
        );
    }
} catch (Throwable $exception) {
    error_log(
        '[QMenuFy Migration] ' . $exception::class . ': '
        . $exception->getMessage()
    );

    fwrite(
        STDERR,
        "Migration failed: " . $exception->getMessage() . "\n"
    );

    exit(1);
}
