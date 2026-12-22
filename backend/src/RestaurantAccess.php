<?php

declare(strict_types=1);

namespace QMenuFy;

final class RestaurantAccess
{
    public static function requireUserId(): int
    {
        $userId = Auth::currentUserId();

        if ($userId === null) {
            Response::error('Authentication required.', 401);
        }

        $stmt = Database::connection()->prepare(
            "SELECT id FROM users
             WHERE id = :id AND status = 'active' LIMIT 1"
        );
        $stmt->execute(['id' => $userId]);

        if (!$stmt->fetchColumn()) {
            Auth::destroySession();
            Response::error('Authentication required.', 401);
        }

        return $userId;
    }

    public static function requireMembership(
        int $restaurantId,
        int $userId,
        bool $manage = false
    ): array {
        $stmt = Database::connection()->prepare(
            "SELECT role FROM restaurant_users
             WHERE restaurant_id = :restaurant_id
               AND user_id = :user_id
             LIMIT 1"
        );

        $stmt->execute([
            'restaurant_id' => $restaurantId,
            'user_id' => $userId,
        ]);

        $membership = $stmt->fetch();

        if (!is_array($membership)) {
            Response::error('Restaurant not found.', 404);
        }

        if (
            $manage
            && !in_array($membership['role'], ['owner', 'admin'], true)
        ) {
            Response::error('You do not have permission to manage this restaurant.', 403);
        }

        return $membership;
    }
}
