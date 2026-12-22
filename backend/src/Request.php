<?php

declare(strict_types=1);

namespace QMenuFy;

final class Request
{
    public static function requireMethod(string $method): void
    {
        if (($_SERVER['REQUEST_METHOD'] ?? '') !== strtoupper($method)) {
            header('Allow: ' . strtoupper($method));
            Response::error('Method not allowed.', 405);
        }
    }

    public static function json(): array
    {
        $contentType = strtolower(
            trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])
        );

        if ($contentType !== 'application/json') {
            Response::error('Content-Type must be application/json.', 415);
        }

        $contentLength = $_SERVER['CONTENT_LENGTH'] ?? null;

        if (
            is_string($contentLength)
            && ctype_digit($contentLength)
            && (int) $contentLength > 16384
        ) {
            Response::error('Request body is invalid or too large.', 413);
        }

        $raw = file_get_contents('php://input');

        if ($raw === false || strlen($raw) > 16384) {
            Response::error('Request body is invalid or too large.', 413);
        }

        try {
            $data = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            Response::error('Invalid JSON request body.', 400);
        }

        if (!is_array($data) || array_is_list($data)) {
            Response::error('A JSON object is required.', 400);
        }

        return $data;
    }
}
