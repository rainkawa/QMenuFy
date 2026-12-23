<?php

declare(strict_types=1);

namespace QMenuFy;

use RuntimeException;

final class Environment
{
    private const ALLOWED_ENVIRONMENTS = [
        'development',
        'test',
        'production',
    ];

    public static function name(): string
    {
        $environment = getenv('APP_ENV');

        if ($environment === false || trim($environment) === '') {
            return 'development';
        }

        $environment = strtolower(trim($environment));

        if (!in_array(
            $environment,
            self::ALLOWED_ENVIRONMENTS,
            true
        )) {
            throw new RuntimeException(
                'APP_ENV must be development, test or production.'
            );
        }

        return $environment;
    }

    public static function isProduction(): bool
    {
        return self::name() === 'production';
    }

    public static function debugEnabled(): bool
    {
        if (self::isProduction()) {
            return false;
        }

        $value = getenv('APP_DEBUG');

        if ($value === false || $value === '') {
            return false;
        }

        return filter_var(
            $value,
            FILTER_VALIDATE_BOOLEAN
        );
    }

    public static function appUrl(): ?string
    {
        $url = getenv('APP_URL');

        if ($url === false || trim($url) === '') {
            return null;
        }

        $url = trim($url);

        if (filter_var($url, FILTER_VALIDATE_URL) === false) {
            return null;
        }

        $parts = parse_url($url);

        if (!is_array($parts)) {
            return null;
        }

        $scheme = strtolower($parts['scheme'] ?? '');

        if (!in_array($scheme, ['http', 'https'], true)) {
            return null;
        }

        if (
            empty($parts['host'])
            || isset($parts['user'])
            || isset($parts['pass'])
        ) {
            return null;
        }

        return rtrim($url, '/');
    }
}
