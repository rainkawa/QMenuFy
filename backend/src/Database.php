<?php

declare(strict_types=1);

namespace QMenuFy;

use PDO;
use RuntimeException;

final class Database
{
    private static ?PDO $connection = null;

    private static function settings(): array
    {
        $configFile = dirname(__DIR__) . '/config/config.php';
        $fileConfig = [];

        if (is_file($configFile)) {
            $loaded = require $configFile;

            if (is_array($loaded)) {
                $fileConfig = $loaded['database'] ?? [];
            }
        }

        $read = static function (
            string $environmentKey,
            string $configKey,
            mixed $default = null
        ) use ($fileConfig): mixed {
            $environmentValue = getenv($environmentKey);

            if ($environmentValue !== false && $environmentValue !== '') {
                return $environmentValue;
            }

            return $fileConfig[$configKey] ?? $default;
        };

        return [
            'host' => $read('QMENUFY_DB_HOST', 'host', '127.0.0.1'),
            'port' => (int) $read('QMENUFY_DB_PORT', 'port', 3306),
            'name' => $read('QMENUFY_DB_NAME', 'name'),
            'username' => $read('QMENUFY_DB_USER', 'username'),
            'password' => $read('QMENUFY_DB_PASSWORD', 'password', ''),
            'charset' => $read('QMENUFY_DB_CHARSET', 'charset', 'utf8mb4'),
        ];
    }

    public static function isConfigured(): bool
    {
        $settings = self::settings();

        return !empty($settings['name'])
            && !empty($settings['username']);
    }

    public static function connection(): PDO
    {
        if (self::$connection instanceof PDO) {
            return self::$connection;
        }

        if (!self::isConfigured()) {
            throw new RuntimeException(
                'Database configuration is missing.'
            );
        }

        if (!extension_loaded('pdo_mysql')) {
            throw new RuntimeException(
                'The PDO MySQL extension is not installed.'
            );
        }

        $settings = self::settings();

        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=%s',
            $settings['host'],
            $settings['port'],
            $settings['name'],
            $settings['charset']
        );

        self::$connection = new PDO(
            $dsn,
            (string) $settings['username'],
            (string) $settings['password'],
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_TIMEOUT => 5,
            ]
        );

        return self::$connection;
    }

    public static function disconnect(): void
    {
        self::$connection = null;
    }
}
