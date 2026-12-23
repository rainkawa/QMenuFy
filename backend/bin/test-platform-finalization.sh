#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

cd "$(dirname "$0")/../.."

JS="assets/platform/js/platform-live.js"
HTML="platform/index.html"

echo "======================================"
echo " QMenuFy v0.9.5 PLATFORM FINALIZATION"
echo "======================================"

grep -q "async function refreshPlatform()" "$JS"
grep -q 'id = "platformLiveRefresh"' "$JS"
grep -q "syncRestaurantPlanFilter()" "$JS"
grep -q 'This action is not available in v0.9.5.' "$JS"
grep -q 'QMenuFy Platform <span>v0.9.5</span>' "$JS"
echo "[PASS] Platform refresh and version controls."

grep -q 'value="archived">Archived</option>' "$HTML"
grep -q 'v0.9.5' "$HTML"
echo "[PASS] Archived filter and HTML release version."

grep -q "QMENUFY_VERSION', '0.9.5'" backend/bootstrap.php
grep -q "QMENUFY_VERSION === '0.9.5'" backend/bin/audit.php
grep -q "v0.9.5 — Platform Admin Finalization" README.md
echo "[PASS] Release metadata aligned."

php -l backend/bootstrap.php
php -l backend/bin/audit.php

if command -v node >/dev/null 2>&1; then
    node --check "$JS"
    echo "[PASS] Platform JavaScript syntax."
else
    echo "[WARN] Node.js unavailable; JavaScript syntax check skipped."
fi

echo
echo "Platform finalization checks passed."
