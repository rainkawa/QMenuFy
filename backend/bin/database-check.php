<?php

declare(strict_types=1);

use QMenuFy\Database;

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI access only.\n");
}

require_once dirname(__DIR__) . '/bootstrap.php';

$failed = 0;

function dbPass(string $message): void
{
    echo "[PASS] {$message}\n";
}

function dbFail(string $message): void
{
    global $failed;
    $failed++;
    echo "[FAIL] {$message}\n";
}

try {
    $db = Database::connection();

    $db->query('SELECT 1')->fetchColumn();
    dbPass('Database connection is working.');

    $tables = $db->query(
        "SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'"
    )->fetchAll(PDO::FETCH_NUM);

    $tableNames = array_map(
        static fn(array $row): string => (string) $row[0],
        $tables
    );

    $required = [
        'users',
        'restaurants',
        'restaurant_users',
        'categories',
        'products',
        'product_translations',
        'plans',
        'restaurant_plan_assignments',
        'auth_attempts',
        'platform_admins',
        'platform_settings',
        'platform_activity_logs',
        'schema_migrations',
    ];

    foreach ($required as $table) {
        if (in_array($table, $tableNames, true)) {
            dbPass("Required table exists: {$table}");
        } else {
            dbFail("Required table missing: {$table}");
        }
    }

    $migrationFiles = glob(dirname(__DIR__) . '/migrations/*.php') ?: [];
    $expected = array_map('basename', $migrationFiles);
    sort($expected, SORT_STRING);

    $applied = $db->query(
        'SELECT migration FROM schema_migrations ORDER BY migration'
    )->fetchAll(PDO::FETCH_COLUMN);

    sort($applied, SORT_STRING);

    if ($expected === $applied) {
        dbPass('All available database migrations are applied.');
    } else {
        dbFail('Database migration state does not match migration files.');
        echo 'Expected: ' . implode(', ', $expected) . "\n";
        echo 'Applied: ' . implode(', ', $applied) . "\n";
    }

    $orphanProducts = (int) $db->query(
        "SELECT COUNT(*)
         FROM products p
         LEFT JOIN categories c
           ON c.id = p.category_id
          AND c.restaurant_id = p.restaurant_id
         WHERE c.id IS NULL"
    )->fetchColumn();

    if ($orphanProducts === 0) {
        dbPass('Product/category ownership integrity is valid.');
    } else {
        dbFail("Found {$orphanProducts} products with invalid category ownership.");
    }

    $orphanMemberships = (int) $db->query(
        "SELECT COUNT(*)
         FROM restaurant_users ru
         LEFT JOIN restaurants r ON r.id = ru.restaurant_id
         LEFT JOIN users u ON u.id = ru.user_id
         WHERE r.id IS NULL OR u.id IS NULL"
    )->fetchColumn();

    if ($orphanMemberships === 0) {
        dbPass('Restaurant membership integrity is valid.');
    } else {
        dbFail("Found {$orphanMemberships} invalid restaurant memberships.");
    }
} catch (Throwable $exception) {
    dbFail('Database check could not complete: ' . $exception->getMessage());
}

echo "\nDatabase Check Summary\n";
echo "Failures: {$failed}\n";

if ($failed > 0) {
    exit(1);
}

echo "Database checks completed successfully.\n";
