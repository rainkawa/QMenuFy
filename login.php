<?php
declare(strict_types=1);

require_once __DIR__ . '/app/auth.php';

$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();

    $username = trim($_POST['username'] ?? '');
    $password = $_POST['password'] ?? '';

    $stmt = db()->prepare(
        'SELECT id, restaurant_id, username, password, role, active
         FROM users WHERE username = ? LIMIT 1'
    );

    $stmt->execute([$username]);
    $user = $stmt->fetch();

    if (
        $user &&
        (int)$user['active'] === 1 &&
        password_verify($password, $user['password'])
    ) {
        session_regenerate_id(true);

        unset($user['password']);
        $_SESSION['user'] = $user;

        if ($user['role'] === 'platform_admin') {
            header('Location: /platform/');
        } else {
            header('Location: /admin/');
        }

        exit;
    }

    $error = 'Invalid username or password.';
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in - QMenuFy</title>
<link rel="stylesheet" href="/assets/css/style.css">
</head>
<body>
<main class="container">
    <h1>QMenuFy</h1>
    <h2>Sign in</h2>

    <?php if ($error): ?>
        <p class="error"><?= htmlspecialchars($error) ?></p>
    <?php endif; ?>

    <form method="POST">
        <input type="hidden" name="csrf"
        value="<?= htmlspecialchars(csrf_token()) ?>">

        <input name="username" placeholder="Username"
        autocomplete="username" required>

        <input name="password" type="password"
        placeholder="Password" autocomplete="current-password"
        required>

        <button type="submit">Sign in</button>
    </form>
</main>
</body>
</html>
