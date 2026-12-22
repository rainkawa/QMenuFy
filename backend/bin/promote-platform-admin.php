<?php

declare(strict_types=1);

use QMenuFy\Database;

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI access only.\n");
}

require_once dirname(__DIR__) . '/bootstrap.php';

$email = trim((string) ($argv[1] ?? ''));

if (
    $email === ''
    || strlen($email) > 190
    || filter_var($email, FILTER_VALIDATE_EMAIL) === false
) {
    fwrite(
        STDERR,
        "Usage: php backend/bin/promote-platform-admin.php user@example.com\n"
    );
    exit(1);
}

try {
    $db = Database::connection();

    $stmt = $db->prepare(
        "SELECT id, name, email, status
         FROM users
         WHERE email = :email
         LIMIT 1"
    );

    $stmt->execute(['email' => strtolower($email)]);
    $user = $stmt->fetch();

    if (!is_array($user)) {
        fwrite(STDERR, "User not found. Register this user first.\n");
        exit(1);
    }

    if ($user['status'] !== 'active') {
        fwrite(STDERR, "Cannot promote an inactive user.\n");
        exit(1);
    }

    $insert = $db->prepare(
        "INSERT IGNORE INTO platform_admins (user_id)
         VALUES (:user_id)"
    );

    $insert->execute(['user_id' => (int) $user['id']]);

    echo "Platform administrator access granted.\n";
    echo "User: " . $user['name'] . "\n";
    echo "Email: " . $user['email'] . "\n";
} catch (Throwable $exception) {
    error_log('[QMenuFy Platform Admin] ' . $exception->getMessage());
    fwrite(STDERR, "Could not promote platform administrator.\n");
    exit(1);
}
