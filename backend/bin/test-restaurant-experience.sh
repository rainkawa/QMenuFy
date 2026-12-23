#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

cd "$(dirname "$0")/../.."

echo "======================================"
echo " QMenuFy v0.9.3 RESTAURANT EXPERIENCE"
echo "======================================"

JS="assets/admin/js/api-integration.js"

test -s "$JS"
grep -q "function renderSetupGuide()" "$JS"
grep -q "qmfSetupGuide" "$JS"
grep -q "data-setup-view" "$JS"
grep -q "renderSetupGuide();" "$JS"
grep -q "Restaurant description" "$JS"
grep -q "Contact information" "$JS"
grep -q "Product photography" "$JS"
echo "[PASS] Restaurant setup guide and checklist actions exist."

grep -q "QMENUFY_VERSION', '0.9.3'" backend/bootstrap.php
grep -q "QMENUFY_VERSION === '0.9.3'" backend/bin/audit.php
grep -q "v0.9.3 — Restaurant Experience" README.md
echo "[PASS] Release metadata is aligned."

if grep -q "CREATE TABLE\|ALTER TABLE\|DROP TABLE" backend/src/DatabaseBackup.php; then
    echo "[FAIL] Unexpected schema mutation in backup class."
    exit 1
fi
echo "[PASS] No database migration or schema change introduced."

php -l backend/bootstrap.php
php -l backend/bin/audit.php

echo
echo "Restaurant experience checks passed."
