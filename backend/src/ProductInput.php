<?php

declare(strict_types=1);

namespace QMenuFy;

final class ProductInput
{
    private const LOCALES = ['sq', 'en', 'tr', 'de'];

    public static function validate(array $input, bool $partial = false): array
    {
        $allowed = [
            'category_id',
            'name',
            'description',
            'price',
            'image_url',
            'sort_order',
            'is_available',
            'translations',
        ];

        foreach (array_keys($input) as $key) {
            if (!in_array($key, $allowed, true)) {
                Response::error('Unsupported product field.', 422);
            }
        }

        $data = [];

        if (!$partial || array_key_exists('category_id', $input)) {
            $value = filter_var(
                $input['category_id'] ?? null,
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 1]]
            );

            if ($value === false) {
                Response::error('A valid category_id is required.', 422);
            }

            $data['category_id'] = (int) $value;
        }

        if (!$partial || array_key_exists('name', $input)) {
            $rawName = $input['name'] ?? null;

            if (!is_string($rawName)) {
                Response::error('Product name must be text.', 422);
            }

            $name = trim($rawName);

            if ($name === '' || strlen($name) > 160) {
                Response::error('Product name must be between 1 and 160 bytes.', 422);
            }

            $data['name'] = $name;
        }

        if (!$partial || array_key_exists('description', $input)) {
            $description = $input['description'] ?? null;

            if ($description !== null && !is_string($description)) {
                Response::error('Description must be a string or null.', 422);
            }

            if (is_string($description) && strlen($description) > 5000) {
                Response::error('Description is too long.', 422);
            }

            $data['description'] = $description;
        }

        if (!$partial || array_key_exists('price', $input)) {
            $price = $input['price'] ?? null;

            if (
                !(is_string($price) || is_int($price) || is_float($price))
                || !is_numeric($price)
                || !is_finite((float) $price)
                || (float) $price < 0
                || (float) $price > 99999999.99
            ) {
                Response::error('A valid price between 0 and 99999999.99 is required.', 422);
            }

            $data['price'] = number_format((float) $price, 2, '.', '');
        }

        if (!$partial || array_key_exists('image_url', $input)) {
            $url = $input['image_url'] ?? null;

            if ($url === '') {
                $url = null;
            }

            if ($url !== null) {
                if (!is_string($url) || strlen($url) > 2048) {
                    Response::error('Invalid image URL.', 422);
                }

                $isManagedUpload = preg_match(
                    '~^/uploads/product-images/[a-f0-9]{32}\\.(jpg|png|webp)$~',
                    $url
                ) === 1;

                $isExternalUrl = filter_var($url, FILTER_VALIDATE_URL) !== false
                    && in_array(
                        strtolower((string) parse_url($url, PHP_URL_SCHEME)),
                        ['http', 'https'],
                        true
                    );

                if (!$isManagedUpload && !$isExternalUrl) {
                    Response::error(
                        'Image URL must be HTTP/HTTPS or a valid managed upload path.',
                        422
                    );
                }
            }

            $data['image_url'] = $url;
        }

        if (!$partial || array_key_exists('sort_order', $input)) {
            $order = filter_var(
                $input['sort_order'] ?? 0,
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 0, 'max_range' => 1000000]]
            );

            if ($order === false) {
                Response::error('sort_order must be between 0 and 1000000.', 422);
            }

            $data['sort_order'] = (int) $order;
        }

        if (!$partial || array_key_exists('is_available', $input)) {
            $available = $input['is_available'] ?? true;

            if (!in_array($available, [true, false, 0, 1], true)) {
                Response::error('is_available must be a boolean.', 422);
            }

            $data['is_available'] = (bool) $available;
        }

        if (array_key_exists('translations', $input)) {
            $translations = $input['translations'];

            if (!is_array($translations)) {
                Response::error('translations must be an object.', 422);
            }

            $clean = [];

            foreach ($translations as $locale => $description) {
                if (!in_array($locale, self::LOCALES, true)) {
                    Response::error('Unsupported translation language.', 422);
                }

                if (!is_string($description) || strlen($description) > 5000) {
                    Response::error('Translation descriptions must be strings up to 5000 bytes.', 422);
                }

                $clean[$locale] = trim($description);
            }

            $data['translations'] = $clean;
        }

        return $data;
    }
}
