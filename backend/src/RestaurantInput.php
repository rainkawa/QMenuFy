<?php

declare(strict_types=1);

namespace QMenuFy;

final class RestaurantInput
{
    public static function validate(
        array $data,
        bool $partial = false
    ): array {
        $allowed = [
            'name', 'slug', 'description', 'email',
            'phone', 'address', 'website', 'status',
        ];

        foreach (array_keys($data) as $key) {
            if (!in_array($key, $allowed, true)) {
                Response::error('Unsupported restaurant field: ' . $key, 422);
            }
        }

        if (!$partial && !array_key_exists('name', $data)) {
            Response::error('Restaurant name is required.', 422);
        }

        $result = [];

        if (array_key_exists('name', $data)) {
            if (!is_string($data['name'])) {
                Response::error('Restaurant name must be text.', 422);
            }

            $name = trim($data['name']);

            if (strlen($name) < 2 || strlen($name) > 160) {
                Response::error('Restaurant name must be between 2 and 160 bytes.', 422);
            }

            $result['name'] = $name;
        }

        if (array_key_exists('slug', $data)) {
            if (!is_string($data['slug'])) {
                Response::error('Slug must be text.', 422);
            }

            $slug = RestaurantSlug::normalize($data['slug']);

            if ($slug === '' || strlen($slug) > 100) {
                Response::error('A valid slug is required.', 422);
            }

            $result['slug'] = $slug;
        }

        $limits = [
            'description' => 5000,
            'email' => 190,
            'phone' => 40,
            'address' => 255,
            'website' => 255,
        ];

        foreach ($limits as $field => $max) {
            if (!array_key_exists($field, $data)) {
                continue;
            }

            $value = $data[$field];

            if ($value !== null && !is_string($value)) {
                Response::error($field . ' must be text or null.', 422);
            }

            $value = $value === null ? null : trim($value);

            if ($value === '') {
                $value = null;
            }

            if ($value !== null && strlen($value) > $max) {
                Response::error($field . ' exceeds the maximum length.', 422);
            }

            if (
                $field === 'email'
                && $value !== null
                && !filter_var($value, FILTER_VALIDATE_EMAIL)
            ) {
                Response::error('A valid email address is required.', 422);
            }

            if ($field === 'website' && $value !== null) {
                $parts = parse_url($value);

                if (
                    !filter_var($value, FILTER_VALIDATE_URL)
                    || !is_array($parts)
                    || !isset($parts['scheme'])
                    || !in_array(strtolower($parts['scheme']), ['http', 'https'], true)
                ) {
                    Response::error('Website must be a valid HTTP or HTTPS URL.', 422);
                }
            }

            $result[$field] = $value;
        }

        if (array_key_exists('status', $data)) {
            if (!in_array($data['status'], ['active', 'inactive'], true)) {
                Response::error('Status must be active or inactive.', 422);
            }

            $result['status'] = $data['status'];
        }

        return $result;
    }
}
