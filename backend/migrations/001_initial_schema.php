<?php

declare(strict_types=1);


return static function (PDO $db): void {
    $statements = [

        "CREATE TABLE users (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(120) NOT NULL,
            email VARCHAR(190) NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            email_verified_at DATETIME NULL,
            last_login_at DATETIME NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uq_users_email (email),
            KEY idx_users_status (status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE restaurants (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(160) NOT NULL,
            slug VARCHAR(100) NOT NULL,
            description TEXT NULL,
            email VARCHAR(190) NULL,
            phone VARCHAR(40) NULL,
            address VARCHAR(255) NULL,
            website VARCHAR(255) NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uq_restaurants_slug (slug),
            UNIQUE KEY uq_restaurants_id (id),
            KEY idx_restaurants_status (status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE restaurant_users (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            restaurant_id BIGINT UNSIGNED NOT NULL,
            user_id BIGINT UNSIGNED NOT NULL,
            role VARCHAR(20) NOT NULL DEFAULT 'owner',
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uq_restaurant_user (restaurant_id, user_id),
            KEY idx_restaurant_users_user (user_id),
            CONSTRAINT fk_restaurant_users_restaurant
                FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
                ON DELETE CASCADE,
            CONSTRAINT fk_restaurant_users_user
                FOREIGN KEY (user_id) REFERENCES users(id)
                ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE categories (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            restaurant_id BIGINT UNSIGNED NOT NULL,
            name VARCHAR(120) NOT NULL,
            sort_order INT NOT NULL DEFAULT 0,
            is_active TINYINT(1) NOT NULL DEFAULT 1,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uq_categories_restaurant_id (restaurant_id, id),
            KEY idx_categories_restaurant_order (restaurant_id, sort_order),
            CONSTRAINT fk_categories_restaurant
                FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
                ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE products (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            restaurant_id BIGINT UNSIGNED NOT NULL,
            category_id BIGINT UNSIGNED NOT NULL,
            name VARCHAR(160) NOT NULL,
            description TEXT NULL,
            price DECIMAL(10,2) NOT NULL,
            image_url VARCHAR(2048) NULL,
            sort_order INT NOT NULL DEFAULT 0,
            is_available TINYINT(1) NOT NULL DEFAULT 1,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            KEY idx_products_restaurant (restaurant_id),
            KEY idx_products_category_order (category_id, sort_order),
            CONSTRAINT fk_products_restaurant
                FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
                ON DELETE CASCADE,
            CONSTRAINT fk_products_category_restaurant
                FOREIGN KEY (restaurant_id, category_id)
                REFERENCES categories(restaurant_id, id)
                ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE product_translations (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            product_id BIGINT UNSIGNED NOT NULL,
            locale VARCHAR(5) NOT NULL,
            description TEXT NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uq_product_translation_locale (product_id, locale),
            CONSTRAINT fk_product_translations_product
                FOREIGN KEY (product_id) REFERENCES products(id)
                ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE plans (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            code VARCHAR(50) NOT NULL,
            name VARCHAR(100) NOT NULL,
            price_cents INT UNSIGNED NOT NULL,
            currency CHAR(3) NOT NULL DEFAULT 'EUR',
            is_active TINYINT(1) NOT NULL DEFAULT 1,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uq_plans_code (code)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE restaurant_plan_assignments (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            restaurant_id BIGINT UNSIGNED NOT NULL,
            plan_id BIGINT UNSIGNED NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            starts_at DATETIME NOT NULL,
            ends_at DATETIME NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            KEY idx_plan_assignments_restaurant (restaurant_id, status),
            KEY idx_plan_assignments_plan (plan_id),
            CONSTRAINT fk_plan_assignments_restaurant
                FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
                ON DELETE CASCADE,
            CONSTRAINT fk_plan_assignments_plan
                FOREIGN KEY (plan_id) REFERENCES plans(id)
                ON DELETE RESTRICT
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

    ];

    foreach ($statements as $statement) {
        $db->exec($statement);
    }

    $seed = $db->prepare(
        "INSERT INTO plans (code, name, price_cents, currency)
         VALUES (:code, :name, :price, 'EUR')"
    );

    $seed->execute([
        'code' => 'standard',
        'name' => 'Standard',
        'price' => 2900,
    ]);

    $seed->execute([
        'code' => 'professional',
        'name' => 'Professional',
        'price' => 3900,
    ]);
};
