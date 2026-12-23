#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

cd "$(dirname "$0")/../.."

echo "=========================================="
echo " QMenuFy v0.9.7 DEPLOYMENT INFRASTRUCTURE"
echo "=========================================="

ROOT=".htaccess"
DOC="DEPLOYMENT.md"
AUDIT="backend/bin/audit.php"

test -f "$ROOT"
grep -q 'RewriteRule \^backend/ - \[F,L,NC\]' "$ROOT"
grep -q 'RewriteRule \^api/ - \[L\]' "$ROOT"
grep -q 'RewriteRule \^assets/ - \[L\]' "$ROOT"
grep -q 'Options -Indexes' "$ROOT"
echo "[PASS] Apache routing and private backend protection."

grep -q 'ExpiresActive On' "$ROOT"
grep -q 'max-age=2592000' "$ROOT"
grep -q 'mod_deflate.c' "$ROOT"
echo "[PASS] Static asset caching and optional compression."

grep -q 'APP_ENV=production' "$DOC"
grep -q 'APP_DEBUG=false' "$DOC"
grep -q 'backend/bin/migrate.php' "$DOC"
grep -q 'api/health.php' "$DOC"
echo "[PASS] Production deployment documentation."

grep -q "QMENUFY_VERSION === '0.9.7'" "$AUDIT"
grep -q 'Release version is 0.9.7.' "$AUDIT"
grep -q 'backend/bin/test-deployment-infrastructure.sh' "$AUDIT"
echo "[PASS] Release audit metadata."

test -f uploads/product-images/.htaccess
grep -q 'Require all denied' uploads/product-images/.htaccess
echo "[PASS] Uploaded image script execution protection."

php -l backend/bootstrap.php
php -l backend/bin/audit.php
php -l backend/bin/migrate.php
php -l backend/bin/environment-check.php

bash -n backend/bin/test-deployment-infrastructure.sh

echo
echo "Deployment infrastructure checks passed."
