<?php

declare(strict_types=1);

namespace QMenuFy;

final class PlatformAccess
{
    public static function requireAdmin(): int
    {
        $userId = RestaurantAccess::requireUserId();

        $stmt = Database::connection()->prepare(
            "SELECT id
             FROM platform_admins
             WHERE user_id = :user_id
             LIMIT 1"
        );

        $stmt->execute(['user_id' => $userId]);

        if (!$stmt->fetchColumn()) {
            Response::error('Platform administrator access required.', 403);
        }

        return $userId;
    }

    public static function log(
        int $actorUserId,
        string $action,
        string $details = '',
        ?int $restaurantId = null
    ): void {
        $stmt = Database::connection()->prepare(
            "INSERT INTO platform_activity_logs
                (actor_user_id, restaurant_id, action, details)
             VALUES
                (:actor_user_id, :restaurant_id, :action, :details)"
        );

        $stmt->execute([
            'actor_user_id' => $actorUserId,
            'restaurant_id' => $restaurantId,
            'action' => $action,
            'details' => $details,
        ]);
    }
}
