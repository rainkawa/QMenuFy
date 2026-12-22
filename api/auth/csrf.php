<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Response;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

\QMenuFy\Request::requireMethod('GET');

Auth::startSession();

Response::success([
    'csrf_token' => Auth::csrfToken(),
]);
