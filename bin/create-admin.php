<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/database.php';

if (PHP_SAPI !== 'cli') {
    exit("CLI only.\n");
}

if ($argc !== 3) {
    exit("Usage: php bin/create-admin.php USERNAME PASSWORD\n");
}

$username = trim($argv[1]);
$password = $argv[2];

if (
    strlen($username) < 3 ||
    strlen($password) < 12
) {
    exit("Username must be 3+ characters and password 12+ characters.\n");
}

$stmt = db()->prepare(
    "SELECT id FROM users WHERE role = 'platform_admin' LIMIT 1"
);
$stmt->execute();

if ($stmt->fetch()) {
    exit("Platform admin already exists.\n");
}

$stmt = db()->prepare(
    "INSERT INTO users (username, password, role)
     VALUES (?, ?, 'platform_admin')"
);

$stmt->execute([
    $username,
    password_hash($password, PASSWORD_DEFAULT)
]);

echo "Platform admin created successfully.\n";
