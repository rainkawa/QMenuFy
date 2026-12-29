<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/auth.php';

$user = require_role('restaurant');
?>
<h1>Restaurant Dashboard</h1>
<p>Welcome, <?= htmlspecialchars($user['username']) ?></p>
<p>Menu management will be added next.</p>
<a href="/logout.php">Logout</a>
