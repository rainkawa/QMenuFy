<?php

declare(strict_types=1);

namespace QMenuFy;

use PDO;

final class RestaurantSlug
{
    public static function normalize(string $value): string
    {
        $value = trim($value);

        if (function_exists('iconv')) {
            $converted = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $value);

            if ($converted !== false) {
                $value = $converted;
            }
        }

        $value = strtolower($value);
        $value = preg_replace('/[^a-z0-9]+/', '-', $value) ?? '';

        return substr(trim($value, '-'), 0, 100);
    }

    public static function unique(
        PDO $db,
        string $base,
        ?int $excludeId = null
    ): string {
        $base = self::normalize($base);

        if ($base === '') {
            $base = 'restaurant';
        }

        $candidate = $base;
        $counter = 2;

        while (true) {
            $sql = "SELECT id FROM restaurants WHERE slug = :slug";
            $params = ['slug' => $candidate];

            if ($excludeId !== null) {
                $sql .= " AND id <> :exclude_id";
                $params['exclude_id'] = $excludeId;
            }

            $stmt = $db->prepare($sql . " LIMIT 1");
            $stmt->execute($params);

            if (!$stmt->fetchColumn()) {
                return $candidate;
            }

            $suffix = '-' . $counter++;
            $candidate = substr($base, 0, 100 - strlen($suffix)) . $suffix;
        }
    }
}
