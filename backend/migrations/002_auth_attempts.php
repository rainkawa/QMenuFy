<?php

declare(strict_types=1);

return static function (PDO $db): void {
    $db->exec(
        "CREATE TABLE auth_attempts (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            action VARCHAR(20) NOT NULL,
            identifier_hash CHAR(64) NOT NULL,
            ip_hash CHAR(64) NOT NULL,
            succeeded TINYINT(1) NOT NULL DEFAULT 0,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            KEY idx_auth_attempts_identifier (action, identifier_hash, created_at),
            KEY idx_auth_attempts_ip (action, ip_hash, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );
};
