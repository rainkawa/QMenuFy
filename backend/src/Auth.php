<?php

declare(strict_types=1);

namespace QMenuFy;

final class Auth
{
    public static function startSession(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }

        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.use_trans_sid', '0');

        $secure = isset($_SERVER['HTTPS'])
            && $_SERVER['HTTPS'] !== ''
            && $_SERVER['HTTPS'] !== 'off';

        session_name('QMENUFY_SESSION');

        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'secure' => $secure,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);

        session_start();
    }

    public static function csrfToken(): string
    {
        self::startSession();

        if (
            !isset($_SESSION['csrf_token'])
            || !is_string($_SESSION['csrf_token'])
        ) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }

        return $_SESSION['csrf_token'];
    }

    public static function verifyCsrf(): void
    {
        self::startSession();

        $provided = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        $stored = $_SESSION['csrf_token'] ?? '';

        if (
            !is_string($provided)
            || !is_string($stored)
            || $provided === ''
            || !hash_equals($stored, $provided)
        ) {
            Response::error('Invalid or missing CSRF token.', 403);
        }
    }

    public static function isRateLimited(
        string $action,
        string $identifier,
        int $limit = 5
    ): bool {
        $statement = Database::connection()->prepare(
            "SELECT COUNT(*)
             FROM auth_attempts
             WHERE action = :action
               AND succeeded = 0
               AND created_at >= DATE_SUB(NOW(), INTERVAL 15 MINUTE)
               AND (
                   identifier_hash = :identifier
                   OR ip_hash = :ip
               )"
        );

        $statement->execute([
            'action' => $action,
            'identifier' => hash(
                'sha256',
                strtolower(trim($identifier))
            ),
            'ip' => self::ipHash(),
        ]);

        return (int) $statement->fetchColumn() >= $limit;
    }

    public static function recordAttempt(
        string $action,
        string $identifier,
        bool $succeeded
    ): void {
        $statement = Database::connection()->prepare(
            "INSERT INTO auth_attempts
                (action, identifier_hash, ip_hash, succeeded)
             VALUES
                (:action, :identifier, :ip, :succeeded)"
        );

        $statement->execute([
            'action' => $action,
            'identifier' => hash(
                'sha256',
                strtolower(trim($identifier))
            ),
            'ip' => self::ipHash(),
            'succeeded' => $succeeded ? 1 : 0,
        ]);
    }

    private static function ipHash(): string
    {
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';

        return hash('sha256', $ip);
    }

    public static function establishSession(int $userId): void
    {
        self::startSession();

        session_regenerate_id(true);

        $_SESSION = [
            'user_id' => $userId,
            'csrf_token' => bin2hex(random_bytes(32)),
        ];
    }

    public static function currentUserId(): ?int
    {
        self::startSession();

        $userId = $_SESSION['user_id'] ?? null;

        return is_int($userId) && $userId > 0
            ? $userId
            : null;
    }

    public static function destroySession(): void
    {
        self::startSession();

        $_SESSION = [];

        session_regenerate_id(true);

        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
}
