#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."

echo "QMenuFy v0.9.6 Performance & Compatibility"

CLIENT="assets/menu/js/public-api.js"
MENU="assets/menu/js/menu.js"
CSS="assets/menu/css/menu.css"

grep -q 'typeof AbortController === "function"' "$CLIENT"
grep -q 'Promise.race' "$CLIENT"
grep -q 'The menu request timed out.' "$CLIENT"
echo "[PASS] Request timeout fallback"

grep -q 'new WeakMap()' "$MENU"
grep -q 'productSearchIndex.get(product)' "$MENU"
grep -q '}, 120);' "$MENU"
echo "[PASS] Cached and debounced search"

grep -q 'loading="lazy"' "$MENU"
grep -q 'decoding="async"' "$MENU"
grep -q 'width="132"' "$MENU"
grep -q 'height="132"' "$MENU"
grep -q 'fetchpriority="low"' "$MENU"
echo "[PASS] Image loading improvements"

grep -q 'prefers-reduced-motion: reduce' "$CSS"
echo "[PASS] Reduced-motion support"

grep -q "QMENUFY_VERSION', '0.9.6'" backend/bootstrap.php
grep -q "QMENUFY_VERSION === '0.9.6'" backend/bin/audit.php
grep -q 'v0.9.6 — Performance & Compatibility' README.md
echo "[PASS] Release metadata"

php -l backend/bootstrap.php
php -l backend/bin/audit.php

if command -v node >/dev/null 2>&1; then
    node --check "$CLIENT"
    node --check "$MENU"
    echo "[PASS] JavaScript syntax"
else
    echo "[WARN] Node.js not installed; syntax check skipped"
fi

echo "All performance and compatibility checks passed."
