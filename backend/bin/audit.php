<?php

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI access only.\n");
}

$root = dirname(__DIR__, 2);
$failed = 0;
$warnings = 0;

function checkPass(string $label): void
{
    echo "[PASS] {$label}\n";
}

function checkFail(string $label): void
{
    global $failed;
    $failed++;
    echo "[FAIL] {$label}\n";
}

function checkWarn(string $label): void
{
    global $warnings;
    $warnings++;
    echo "[WARN] {$label}\n";
}

if (PHP_VERSION_ID >= 80100) {
    checkPass('PHP version: ' . PHP_VERSION);
} else {
    checkFail('PHP 8.1 or newer is required.');
}

if (extension_loaded('pdo')) {
    checkPass('PDO extension available.');
} else {
    checkFail('PDO extension is missing.');
}

if (extension_loaded('pdo_mysql')) {
    checkPass('PDO MySQL extension available.');
} else {
    checkWarn('PDO MySQL is not installed in this environment.');
}

$bootstrap = $root . '/backend/bootstrap.php';

if (!is_file($bootstrap)) {
    checkFail('Backend bootstrap file exists.');
    exit(1);
}

$bootstrapSource = file_get_contents($bootstrap);

$includePosition = strpos(
    $bootstrapSource,
    "require_once __DIR__ . '/src/Security.php';"
);

$callPosition = strpos(
    $bootstrapSource,
    '\\QMenuFy\\Security::sendHeaders();'
);

if (
    $includePosition !== false
    && $callPosition !== false
    && $includePosition < $callPosition
) {
    checkPass('Security class is loaded before use.');
} else {
    checkFail('Security bootstrap loading order.');
}

require_once $bootstrap;

if (
    defined('QMENUFY_VERSION')
    && QMENUFY_VERSION === '1.0.3.1'
) {
    checkPass('Release version is 1.0.3.1.');
} else {
    checkFail('Release version mismatch. Expected 1.0.3.1.');
}

$classes = [
    'QMenuFy\\Security',
    'QMenuFy\\Environment',
    'QMenuFy\\Response',
    'QMenuFy\\Database',
    'QMenuFy\\DatabaseBackup',
    'QMenuFy\\Request',
    'QMenuFy\\Auth',
    'QMenuFy\\RestaurantAccess',
    'QMenuFy\\RestaurantInput',
    'QMenuFy\\RestaurantSlug',
    'QMenuFy\\CategoryInput',
    'QMenuFy\\ProductInput',
    'QMenuFy\\PlatformAccess',
];

foreach ($classes as $class) {
    if (class_exists($class)) {
        checkPass("Class loaded: {$class}");
    } else {
        checkFail("Class missing: {$class}");
    }
}

$requiredFiles = [
    'api/health.php',
    'backend/bin/environment-check.php',
    'backend/bin/test-security-hardening.sh',
    'backend/bin/test-security-finalization.sh',
    'backend/bin/test-access-control.sh',
    'backend/bin/backup.php',
    'backend/bin/verify-backup.php',
    'backend/bin/restore.php',
    'backend/bin/database-check.php',
    'backend/bin/test-database-backup.sh',
    'backend/bin/test-restaurant-experience.sh',
    'backend/bin/test-public-menu-optimization.sh',
    'backend/bin/test-platform-finalization.sh',
    'backend/bin/test-performance-compatibility.sh',
    'backend/bin/test-deployment-infrastructure.sh',
    'backend/bin/test-end-to-end.sh',
    'backend/bin/test-release-candidate.sh',
    'backend/src/DatabaseBackup.php',
    'backend/src/Environment.php',
    'api/auth/csrf.php',
    'api/auth/register.php',
    'api/auth/login.php',
    'api/auth/logout.php',
    'api/auth/me.php',
    'api/auth/profile.php',
    'api/auth/password.php',
    'api/restaurants/index.php',
    'api/restaurants/item.php',
    'api/categories/index.php',
    'api/categories/item.php',
    'api/categories/reorder.php',
    'api/products/index.php',
    'api/products/item.php',
    'api/products/reorder.php',
    'api/products/upload-image.php',
    'api/public/menu.php',
    'api/platform/dashboard.php',
    'api/platform/restaurants.php',
    'api/platform/restaurant.php',
    'api/platform/plans.php',
    'api/platform/plan.php',
    'api/platform/settings.php',
    'api/platform/activity.php',
    'api/platform/onboard.php',
];

foreach ($requiredFiles as $file) {
    if (is_file($root . '/' . $file)) {
        checkPass("Endpoint exists: {$file}");
    } else {
        checkFail("Endpoint missing: {$file}");
    }
}

$migrations = glob($root . '/backend/migrations/*.php') ?: [];
sort($migrations, SORT_STRING);

if (count($migrations) >= 3) {
    checkPass('Database migration files found: ' . count($migrations));
} else {
    checkFail('Expected database migrations are missing.');
}

foreach ($migrations as $migrationFile) {
    try {
        $migration = require $migrationFile;

        if (is_callable($migration)) {
            checkPass('Migration structure: ' . basename($migrationFile));
        } else {
            checkFail('Invalid migration: ' . basename($migrationFile));
        }
    } catch (Throwable $exception) {
        checkFail('Migration load failed: ' . basename($migrationFile));
    }
}

if (is_file($root . '/backend/config/config.example.php')) {
    checkPass('Example database configuration exists.');
} else {
    checkFail('Example database configuration missing.');
}

if (is_file($root . '/.env.example')) {
    checkPass('Production environment template exists.');
} else {
    checkFail('Production environment template missing.');
}

if (is_file($root . '/uploads/product-images/.htaccess')) {
    checkPass('Upload directory protection exists.');
} else {
    checkFail('Upload directory protection missing.');
}

if (\QMenuFy\Database::isConfigured()) {
    checkWarn('Database credentials detected; live database connectivity is not tested by this audit.');
} else {
    checkWarn('Database is not configured in this local environment; live API tests require hosting DB.');
}

echo "\n";
echo "Release Candidate Audit Summary\n";
echo "Passed checks completed. Warnings: {$warnings}. Failed: {$failed}.\n";

if ($failed > 0) {
    exit(1);
}

echo "Static release-candidate audit completed successfully.\n";
