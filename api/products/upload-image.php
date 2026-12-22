<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Database;
use QMenuFy\Response;
use QMenuFy\RestaurantAccess;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    Response::error('Method not allowed.', 405);
}

$userId = RestaurantAccess::requireUserId();
Auth::verifyCsrf();

$productId = filter_var(
    $_POST['product_id'] ?? '',
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($productId === false) {
    Response::error('A valid product_id is required.', 422);
}

$db = Database::connection();

$stmt = $db->prepare(
    "SELECT id, restaurant_id, image_url
     FROM products
     WHERE id = :id
     LIMIT 1"
);
$stmt->execute(['id' => (int) $productId]);
$product = $stmt->fetch();

if (!is_array($product)) {
    Response::error('Product not found.', 404);
}

$restaurantId = (int) $product['restaurant_id'];

RestaurantAccess::requireMembership($restaurantId, $userId, true);

$uploadDirectory = dirname(__DIR__, 2) . '/uploads/product-images';

if (!is_dir($uploadDirectory)) {
    if (!mkdir($uploadDirectory, 0755, true) && !is_dir($uploadDirectory)) {
        Response::error('Upload directory is unavailable.', 500);
    }
}

$deleteManagedImage = static function (?string $url) use ($uploadDirectory): void {
    if (!is_string($url) || $url === '') {
        return;
    }

    if (!preg_match(
        '~^/uploads/product-images/[a-f0-9]{32}\.(jpg|png|webp)$~',
        $url
    )) {
        return;
    }

    $filename = basename($url);
    $directory = realpath($uploadDirectory);

    if ($directory === false) {
        return;
    }

    $target = $directory . DIRECTORY_SEPARATOR . $filename;

    if (is_file($target) && !is_link($target)) {
        @unlink($target);
    }
};

/*
 * Remove the current managed image.
 * Send product_id and remove=1.
 */
if (($_POST['remove'] ?? '') === '1') {
    $oldImage = $product['image_url'];

    $update = $db->prepare(
        "UPDATE products
         SET image_url = NULL
         WHERE id = :id AND restaurant_id = :restaurant_id"
    );

    $update->execute([
        'id' => (int) $productId,
        'restaurant_id' => $restaurantId,
    ]);

    $deleteManagedImage(is_string($oldImage) ? $oldImage : null);

    Response::success([
        'product_id' => (int) $productId,
        'image_url' => null,
        'message' => 'Product image removed.',
    ]);
}

if (!isset($_FILES['image']) || !is_array($_FILES['image'])) {
    Response::error('An image file is required.', 422);
}

$file = $_FILES['image'];

if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    $uploadErrors = [
        UPLOAD_ERR_INI_SIZE => 'Image exceeds the server upload limit.',
        UPLOAD_ERR_FORM_SIZE => 'Image exceeds the allowed size.',
        UPLOAD_ERR_PARTIAL => 'Image upload was incomplete.',
        UPLOAD_ERR_NO_FILE => 'No image was selected.',
        UPLOAD_ERR_NO_TMP_DIR => 'Temporary upload directory is unavailable.',
        UPLOAD_ERR_CANT_WRITE => 'Server could not save the uploaded image.',
        UPLOAD_ERR_EXTENSION => 'Upload was blocked by a server extension.',
    ];

    $errorCode = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);

    Response::error(
        $uploadErrors[$errorCode] ?? 'Image upload failed.',
        422
    );
}

$tmpPath = $file['tmp_name'] ?? '';
$fileSize = (int) ($file['size'] ?? 0);

if (
    !is_string($tmpPath)
    || $tmpPath === ''
    || !is_uploaded_file($tmpPath)
) {
    Response::error('Invalid uploaded file.', 422);
}

if ($fileSize < 1 || $fileSize > 5 * 1024 * 1024) {
    Response::error('Image must be smaller than 5 MB.', 422);
}

if (!class_exists('finfo')) {
    Response::error('Server file validation is unavailable.', 500);
}

$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = $finfo->file($tmpPath);

$allowedTypes = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp',
];

if (!is_string($mime) || !isset($allowedTypes[$mime])) {
    Response::error('Only JPEG, PNG and WebP images are allowed.', 422);
}

$imageInfo = @getimagesize($tmpPath);

if (
    !is_array($imageInfo)
    || !isset($imageInfo['mime'])
    || $imageInfo['mime'] !== $mime
    || (int) ($imageInfo[0] ?? 0) < 1
    || (int) ($imageInfo[1] ?? 0) < 1
) {
    Response::error('The uploaded file is not a valid image.', 422);
}

$extension = $allowedTypes[$mime];
$filename = bin2hex(random_bytes(16)) . '.' . $extension;
$destination = $uploadDirectory . DIRECTORY_SEPARATOR . $filename;

if (!move_uploaded_file($tmpPath, $destination)) {
    Response::error('Could not store the uploaded image.', 500);
}

@chmod($destination, 0644);

$imageUrl = '/uploads/product-images/' . $filename;
$oldImage = $product['image_url'];

try {
    $update = $db->prepare(
        "UPDATE products
         SET image_url = :image_url
         WHERE id = :id AND restaurant_id = :restaurant_id"
    );

    $update->execute([
        'image_url' => $imageUrl,
        'id' => (int) $productId,
        'restaurant_id' => $restaurantId,
    ]);
} catch (Throwable $exception) {
    @unlink($destination);
    throw $exception;
}

$deleteManagedImage(is_string($oldImage) ? $oldImage : null);

Response::success([
    'product_id' => (int) $productId,
    'image_url' => $imageUrl,
    'mime_type' => $mime,
    'size' => $fileSize,
    'message' => 'Product image uploaded successfully.',
]);
