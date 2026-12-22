<?php

declare(strict_types=1);

return static function (PDO $db): void {
    $db->exec(
        "CREATE TABLE platform_admins (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            user_id BIGINT UNSIGNED NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uq_platform_admin_user (user_id),
            CONSTRAINT fk_platform_admin_user
                FOREIGN KEY (user_id) REFERENCES users(id)
                ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    $db->exec(
        "CREATE TABLE platform_settings (
            setting_key VARCHAR(100) NOT NULL PRIMARY KEY,
            setting_value TEXT NOT NULL,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    $db->exec(
        "CREATE TABLE platform_activity_logs (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            actor_user_id BIGINT UNSIGNED NULL,
            restaurant_id BIGINT UNSIGNED NULL,
            action VARCHAR(120) NOT NULL,
            details TEXT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            KEY idx_platform_activity_created (created_at),
            KEY idx_platform_activity_restaurant (restaurant_id),
            CONSTRAINT fk_platform_activity_actor
                FOREIGN KEY (actor_user_id) REFERENCES users(id)
                ON DELETE SET NULL,
            CONSTRAINT fk_platform_activity_restaurant
                FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
                ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    $settings = [
        'name' => 'QMenuFy',
        'support_email' => '',
        'currency' => 'EUR',
    ];

    $insert = $db->prepare(
        "INSERT INTO platform_settings (setting_key, setting_value)
         VALUES (:setting_key, :setting_value)"
    );

    foreach ($settings as $key => $value) {
        $insert->execute([
            'setting_key' => $key,
            'setting_value' => $value,
        ]);
    }
};
