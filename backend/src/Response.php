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

    public static function publicSuccess(
        array $data = [],
        int $maxAge = 60,
        int $staleWhileRevalidate = 300
    ): void {
        $payload = [
            'success' => true,
            'data' => $data,
        ];

        $body = json_encode(
            $payload,
            JSON_UNESCAPED_UNICODE
            | JSON_UNESCAPED_SLASHES
            | JSON_INVALID_UTF8_SUBSTITUTE
        );

        if (!is_string($body)) {
            self::error('The public menu could not be encoded.', 500);
        }

        $etag = '"' . hash('sha256', $body) . '"';

        header('Cache-Control: public, max-age='
            . max(0, $maxAge)
            . ', stale-while-revalidate='
            . max(0, $staleWhileRevalidate)
        );
        header('ETag: ' . $etag);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');

        $requestTags = trim((string) ($_SERVER['HTTP_IF_NONE_MATCH'] ?? ''));

        if ($requestTags !== '') {
            foreach (explode(',', $requestTags) as $tag) {
                $tag = trim($tag);
                $normalized = preg_replace('/^W\//', '', $tag);

                if ($tag === '*' || $normalized === $etag) {
                    http_response_code(304);
                    exit;
                }
            }
        }

        http_response_code(200);
        echo $body;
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
