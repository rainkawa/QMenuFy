<?php

declare(strict_types=1);

use QMenuFy\Auth;
use QMenuFy\Request;
use QMenuFy\Response;

require_once dirname(__DIR__, 2) . '/backend/bootstrap.php';

Request::requireMethod('POST');
Auth::startSession();
Auth::verifyCsrf();

Auth::destroySession();

Response::success([
    'message' => 'Logged out successfully.',
    'csrf_token' => Auth::csrfToken(),
]);
