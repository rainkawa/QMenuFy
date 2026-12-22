<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Request;
use QMenuFy\Response;
use QMenuFy\PlatformAccess;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

$method = $_SERVER['REQUEST_METHOD'] ?? '';

$adminId = PlatformAccess::requireAdmin();
$db = Database::connection();

if ($method === 'GET') {
    $rows = $db->query(
        "SELECT setting_key, setting_value
         FROM platform_settings"
    )->fetchAll();

    $settings = [];

    foreach ($rows as $row) {
        $settings[$row['setting_key']] = $row['setting_value'];
    }

    Response::success(['settings' => $settings]);
}

if ($method === 'PATCH') {
    Auth::verifyCsrf();

    $body = Request::json();

    foreach (array_keys($body) as $key) {
        if (!in_array($key, ['name', 'support_email', 'currency'], true)) {
            Response::error('Unknown setting: ' . $key, 422);
        }
    }

    if ($body === []) {
        Response::error('No settings provided.', 422);
    }

    $clean = [];

    if (array_key_exists('name', $body)) {
        if (
            !is_string($body['name'])
            || trim($body['name']) === ''
            || strlen(trim($body['name'])) > 60
        ) {
            Response::error('Platform name must be 1–60 characters.', 422);
        }

        $clean['name'] = trim($body['name']);
    }

    if (array_key_exists('support_email', $body)) {
        $email = trim((string) $body['support_email']);

        if (
            $email !== ''
            && (
                strlen($email) > 190
                || filter_var($email, FILTER_VALIDATE_EMAIL) === false
            )
        ) {
            Response::error('Invalid support email.', 422);
        }

        $clean['support_email'] = $email;
    }

    if (array_key_exists('currency', $body)) {
        if ($body['currency'] !== 'EUR') {
            Response::error('Only EUR currency is currently supported.', 422);
        }

        $clean['currency'] = 'EUR';
    }

    $upsert = $db->prepare(
        "INSERT INTO platform_settings (setting_key, setting_value)
         VALUES (:setting_key, :setting_value)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)"
    );

    foreach ($clean as $key => $value) {
        $upsert->execute([
            'setting_key' => $key,
            'setting_value' => $value,
        ]);
    }

    PlatformAccess::log(
        $adminId,
        'Platform settings updated',
        'Platform configuration was updated.'
    );

    Response::success([
        'message' => 'Platform settings saved.',
        'settings' => $clean,
    ]);
}

header('Allow: GET, PATCH');
Response::error('Method not allowed.', 405);
