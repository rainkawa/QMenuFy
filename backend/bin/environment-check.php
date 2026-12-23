<?php

declare(strict_types=1);

use QMenuFy\Database;
use QMenuFy\Environment;

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI access only.\n");
}

require_once dirname(__DIR__) . '/bootstrap.php';

$failed = 0;
$warnings = 0;

function envPass(string $message): void
{
    echo "[PASS] {$message}\n";
}

function envFail(string $message): void
{
    global $failed;

    $failed++;
    echo "[FAIL] {$message}\n";
}

function envWarn(string $message): void
{
    global $warnings;

    $warnings++;
    echo "[WARN] {$message}\n";
}

echo "========================================\n";
echo " QMenuFy Environment Check\n";
echo "========================================\n";

if (PHP_VERSION_ID >= 80100) {
    envPass('PHP version: ' . PHP_VERSION);
} else {
    envFail('PHP 8.1 or newer is required.');
}

if (extension_loaded('pdo')) {
    envPass('PDO extension available.');
} else {
    envFail('PDO extension is missing.');
}

if (extension_loaded('pdo_mysql')) {
    envPass('PDO MySQL extension available.');
} else {
    if (Environment::isProduction()) {
        envFail('PDO MySQL extension is required in production.');
    } else {
        envWarn('PDO MySQL extension is unavailable.');
    }
}

if (extension_loaded('openssl')) {
    envPass('OpenSSL extension available.');
} else {
    envFail('OpenSSL extension is missing.');
}

echo "\n";
echo "Application configuration\n";

echo 'Environment: ' . QMENUFY_ENVIRONMENT . "\n";

if (Environment::isProduction()) {
    envPass('Production environment selected.');

    if (QMENUFY_DEBUG === false) {
        envPass('Debug output disabled in production.');
    } else {
        envFail('Debug output must be disabled in production.');
    }
} else {
    envPass('Non-production environment selected.');
}

$appUrl = Environment::appUrl();

if ($appUrl !== null) {
    envPass('Application URL is valid.');
} else {
    if (Environment::isProduction()) {
        envFail('Valid APP_URL is required in production.');
    } else {
        envWarn('APP_URL is not configured.');
    }
}

echo "\n";
echo "Database configuration\n";

if (Database::isConfigured()) {
    envPass('Database credentials are configured.');
} else {
    if (Environment::isProduction()) {
        envFail('Database configuration is required in production.');
    } else {
        envWarn('Database credentials are not configured.');
    }
}

$configFile = dirname(__DIR__) . '/config/config.php';

if (is_file($configFile)) {
    $permissions = fileperms($configFile);

    if ($permissions !== false && ($permissions & 0004) !== 0) {
        envWarn('Private config.php is readable by other users.');
    } else {
        envPass('Private database configuration file permissions checked.');
    }
} else {
    envPass('No local private config.php file found.');
}

echo "\n";
echo "========================================\n";
echo " Environment Check Summary\n";
echo "Warnings: {$warnings}\n";
echo "Failures: {$failed}\n";
echo "========================================\n";

if ($failed > 0) {
    exit(1);
}

echo "Environment checks completed successfully.\n";
