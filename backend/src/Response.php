<?php

declare(strict_types=1);

namespace QMenuFy;

final class Response
{
    public static function json(array $data, int $status = 200): void
    {
        http_response_code($status);

        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, no-cache, must-revalidate');
        header('X-Content-Type-Options: nosniff');

        echo json_encode(
            $data,
            JSON_UNESCAPED_UNICODE
            | JSON_UNESCAPED_SLASHES
            | JSON_INVALID_UTF8_SUBSTITUTE
        );

        exit;
    }

    public static function success(
        array $data = [],
        int $status = 200
    ): void {
        self::json([
            'success' => true,
            'data' => $data,
        ], $status);
    }

    public static function error(
        string $message,
        int $status = 400
    ): void {
        self::json([
            'success' => false,
            'error' => [
                'message' => $message,
            ],
        ], $status);
    }
}
