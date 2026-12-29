CREATE DATABASE IF NOT EXISTS qmenufy
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE qmenufy;

CREATE TABLE users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    restaurant_id BIGINT UNSIGNED NULL,
    username VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('platform_admin','restaurant') NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE restaurants (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(180) NOT NULL UNIQUE,
    description TEXT NULL,
    logo VARCHAR(255) NULL,
    default_language VARCHAR(5) NOT NULL DEFAULT 'sq',
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

ALTER TABLE users
ADD CONSTRAINT fk_users_restaurant
FOREIGN KEY (restaurant_id)
REFERENCES restaurants(id)
ON DELETE SET NULL;

CREATE TABLE categories (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    restaurant_id BIGINT UNSIGNED NOT NULL,
    name_sq VARCHAR(150) NOT NULL,
    name_en VARCHAR(150) NULL,
    name_tr VARCHAR(150) NULL,
    name_de VARCHAR(150) NULL,
    position INT NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (restaurant_id)
    REFERENCES restaurants(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE products (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    restaurant_id BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    name_sq VARCHAR(180) NOT NULL,
    name_en VARCHAR(180) NULL,
    name_tr VARCHAR(180) NULL,
    name_de VARCHAR(180) NULL,
    description_sq TEXT NULL,
    description_en TEXT NULL,
    description_tr TEXT NULL,
    description_de TEXT NULL,
    price DECIMAL(10,2) NOT NULL DEFAULT 0,
    image VARCHAR(255) NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    position INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (restaurant_id)
    REFERENCES restaurants(id)
    ON DELETE CASCADE,
    FOREIGN KEY (category_id)
    REFERENCES categories(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;
