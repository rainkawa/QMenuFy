<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/auth.php';

$user = require_role('platform_admin');
?>
<h1>QMenuFy Platform</h1>
<p>Welcome, <?= htmlspecialchars($user['username']) ?></p>
<p>Restaurant management will be added next.</p>
<a href="/logout.php">Logout</a>
