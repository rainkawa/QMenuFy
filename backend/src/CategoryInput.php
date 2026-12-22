<?php

declare(strict_types=1);

namespace QMenuFy;

final class CategoryInput
{
    public static function validate(array $data, bool $partial = false): array
    {
        $allowed = ['name', 'sort_order', 'is_active'];

        foreach (array_keys($data) as $key) {
            if (!in_array($key, $allowed, true)) {
                Response::error('Unsupported category field: ' . $key, 422);
            }
        }

        $result = [];

        if (array_key_exists('name', $data)) {
            if (!is_string($data['name'])) {
                Response::error('Category name must be text.', 422);
            }

            $name = trim($data['name']);

            if ($name === '' || strlen($name) > 120) {
                Response::error('Category name must contain 1 to 120 bytes.', 422);
            }

            $result['name'] = $name;
        } elseif (!$partial) {
            Response::error('Category name is required.', 422);
        }

        if (array_key_exists('sort_order', $data)) {
            if (
                !is_int($data['sort_order'])
                || $data['sort_order'] < 0
                || $data['sort_order'] > 1000000
            ) {
                Response::error('Invalid sort_order.', 422);
            }

            $result['sort_order'] = $data['sort_order'];
        }

        if (array_key_exists('is_active', $data)) {
            $value = $data['is_active'];

            if (!is_bool($value) && !in_array($value, [0, 1], true)) {
                Response::error('is_active must be a boolean.', 422);
            }

            $result['is_active'] = (bool) $value;
        }

        return $result;
    }
}
