<?php
declare(strict_types=1);

namespace QMenuFy;

use RuntimeException;

final class Auth
{
    public const SESSION_IDLE_TIMEOUT = 1800;
    public const SESSION_ABSOLUTE_TIMEOUT = 43200;

    private static bool $sessionInitialized = false;

    public static function startSession(): void
    {
        if (self::$sessionInitialized) {
            return;
        }

        if (session_status() !== PHP_SESSION_ACTIVE) {
            ini_set('session.use_strict_mode', '1');
            ini_set('session.use_only_cookies', '1');
            ini_set('session.use_trans_sid', '0');
            ini_set('session.cookie_httponly', '1');
            ini_set('session.cookie_samesite', 'Lax');

            $secure = isset($_SERVER['HTTPS'])
                && $_SERVER['HTTPS'] !== ''
                && strtolower((string) $_SERVER['HTTPS']) !== 'off';

            session_name('QMENUFY_SESSION');

            session_set_cookie_params([
                'lifetime' => 0,
                'path' => '/',
                'secure' => $secure,
                'httponly' => true,
                'samesite' => 'Lax',
            ]);

            if (!session_start()) {
                throw new RuntimeException('Unable to start secure session.');
            }
        }

        $now = time();
        $createdAt = $_SESSION['created_at'] ?? $now;
        $lastActivity = $_SESSION['last_activity_at'] ?? $now;

        $createdAt = is_int($createdAt) ? $createdAt : $now;
        $lastActivity = is_int($lastActivity) ? $lastActivity : $now;

        $expired = isset($_SESSION['user_id']) && (
            ($now - $lastActivity) > self::SESSION_IDLE_TIMEOUT
            || ($now - $createdAt) > self::SESSION_ABSOLUTE_TIMEOUT
        );

        if ($expired) {
            $_SESSION = [];

            if (!session_regenerate_id(true)) {
                throw new RuntimeException('Unable to rotate expired session.');
            }

            $now = time();
            $createdAt = $now;
        }

        $_SESSION['created_at'] = $createdAt;
        $_SESSION['last_activity_at'] = $now;

        self::$sessionInitialized = true;
    }

    public static function csrfToken(): string
    {
        self::startSession();

        if (!isset($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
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
        $limit = max(1, $limit);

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
            'identifier' => hash('sha256', strtolower(trim($identifier))),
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
            'identifier' => hash('sha256', strtolower(trim($identifier))),
            'ip' => self::ipHash(),
            'succeeded' => $succeeded ? 1 : 0,
        ]);
    }

    private static function ipHash(): string
    {
        return hash('sha256', (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
    }

    public static function establishSession(int $userId): void
    {
        self::startSession();

        if (!session_regenerate_id(true)) {
            throw new RuntimeException('Unable to rotate authenticated session.');
        }

        $now = time();

        $_SESSION = [
            'user_id' => $userId,
            'csrf_token' => bin2hex(random_bytes(32)),
            'created_at' => $now,
            'last_activity_at' => $now,
        ];
    }

    public static function currentUserId(): ?int
    {
        self::startSession();

        $userId = $_SESSION['user_id'] ?? null;

        return is_int($userId) && $userId > 0 ? $userId : null;
    }

    public static function destroySession(): void
    {
        self::startSession();

        $_SESSION = [];

        if (!session_regenerate_id(true)) {
            throw new RuntimeException('Unable to rotate logged-out session.');
        }

        $now = time();

        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        $_SESSION['created_at'] = $now;
        $_SESSION['last_activity_at'] = $now;
    }
}
