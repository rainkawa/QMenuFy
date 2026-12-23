#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

cd "$(dirname "$0")/../.."

echo "=========================================="
echo " QMenuFy v0.9.4 PUBLIC MENU OPTIMIZATION"
echo "=========================================="

RESPONSE="backend/src/Response.php"
API="api/public/menu.php"
CLIENT="assets/menu/js/public-api.js"
MENU="assets/menu/js/menu.js"
HTML="menu.html"

grep -q "publicSuccess(" "$RESPONSE"
grep -q "HTTP_IF_NONE_MATCH" "$RESPONSE"
grep -q "ETag:" "$RESPONSE"
grep -q "stale-while-revalidate" "$RESPONSE"
echo "[PASS] Public ETag and HTTP cache support."

grep -q "Response::publicSuccess(" "$API"
echo "[PASS] Public menu API uses cacheable response."

grep -q 'cache: "default"' "$CLIENT"
grep -q "new AbortController()" "$CLIENT"
grep -q "The menu request timed out." "$CLIENT"
grep -q "updateRestaurantMetadata(restaurant)" "$CLIENT"
grep -q "application/ld+json" "$CLIENT"
grep -q "og:title" "$CLIENT"
echo "[PASS] Client caching, timeout and SEO metadata."

grep -q 'decoding="async"' "$MENU"
echo "[PASS] Product image asynchronous decoding."

grep -q 'role="status" aria-live="polite"' "$HTML"
echo "[PASS] Accessible menu status messages."

grep -q "QMENUFY_VERSION', '0.9.4'" backend/bootstrap.php
grep -q "QMENUFY_VERSION === '0.9.4'" backend/bin/audit.php
grep -q "v0.9.4 — Public Menu Optimization" README.md
echo "[PASS] Release version metadata."

php -l backend/src/Response.php
php -l api/public/menu.php
php -l backend/bootstrap.php
php -l backend/bin/audit.php

if command -v node >/dev/null 2>&1; then
    node --check "$CLIENT"
    node --check "$MENU"
    echo "[PASS] JavaScript syntax."
else
    echo "[WARN] Node.js not installed; JavaScript syntax check skipped."
fi

echo
echo "Public menu optimization checks passed."
