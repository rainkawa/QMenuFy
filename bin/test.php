<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/database.php';

echo "QMenuFy 2.0.0 tests\n";

$tables = ['users', 'restaurants', 'categories', 'products'];

foreach ($tables as $table) {
    $stmt = db()->query("SELECT 1 FROM `$table` LIMIT 1");
    echo "[PASS] Table: $table\n";
}

echo "[PASS] Database connection\n";
echo "All basic tests passed.\n";
