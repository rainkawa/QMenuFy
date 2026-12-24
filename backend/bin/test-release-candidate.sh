#!/data/data/com.termux/files/usr/bin/bash

set -Eeuo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

echo "=========================================="
echo " QMenuFy v1.0.3.1 RELEASE CANDIDATE CHECK"
echo "=========================================="

fail() {
    echo "[FAIL] $1"
    exit 1
}

pass() {
    echo "[PASS] $1"
}

# Required commands
for cmd in php bash python git curl mariadb; do
    command -v "$cmd" >/dev/null 2>&1 || fail "Missing command: $cmd"
done

# Release metadata
python - <<'PY'
from pathlib import Path
import re

bootstrap = Path("backend/bootstrap.php").read_text()
audit = Path("backend/bin/audit.php").read_text()
readme = Path("README.md").read_text()
e2e = Path("backend/bin/test-end-to-end.sh").read_text()
access = Path("backend/bin/test-access-control.sh").read_text()

checks = {
    "Bootstrap version": "QMENUFY_VERSION', '1.0.3.1'" in bootstrap,
    "Audit version": "QMENUFY_VERSION === '1.0.3.1'" in audit,
    "Audit success version": "Release version is 1.0.3.1." in audit,
    "README release entry": "### v1.0.3.1 — Tenant Isolation Test Safety Patch" in readme,
    "E2E health version": 'payload.get("version") == "1.0.3.1"' in e2e,
    "E2E banner": "QMenuFy v1.0.3.1 END-TO-END TEST SUITE" in e2e,
    "Access test banner": "QMenuFy v1.0.3.1 TENANT ISOLATION TEST" in access,
    "Scoped test cleanup": "CREATE TEMPORARY TABLE qmenufy_access_cleanup_restaurants" in access
        and "id NOT IN" not in access,
    "Single restaurant isolation block": access.count("# RESTAURANT RESOURCE ISOLATION") == 1,
    "Single reorder isolation block": access.count("# CATEGORY AND PRODUCT REORDER ISOLATION") == 1,
    "Single image ownership block": access.count("# PRODUCT IMAGE OWNERSHIP") == 1,
    "Public menu tenant isolation": "# PUBLIC MENU TENANT ISOLATION" in access,
}

for name, ok in checks.items():
    if not ok:
        print(f"[FAIL] {name}")
        raise SystemExit(1)
    print(f"[PASS] {name}")
PY

# Required release files
for file in \
    .htaccess \
    .gitignore \
    .env.example \
    DEPLOYMENT.md \
    backend/config/config.example.php \
    backend/bin/audit.php \
    backend/bin/environment-check.php \
    backend/bin/migrate.php \
    backend/bin/test-end-to-end.sh \
    backend/bin/test-deployment-infrastructure.sh \
    backend/bin/test-release-candidate.sh \
    api/platform/onboard.php \
    backend/bin/test-platform-onboarding.sh \
    backend/bin/test-security-finalization.sh \
    backend/bin/test-access-control.sh \
    api/health.php
do
    [[ -f "$file" ]] || fail "Missing release file: $file"
done

pass "Required production and release files exist."

# Private config must not be tracked
if git ls-files --error-unmatch backend/config/config.php >/dev/null 2>&1; then
    fail "Private database config is tracked by Git."
fi

git check-ignore -q backend/config/config.php ||
    fail "Private database config is not ignored."

pass "Private database configuration is excluded from Git."

# PHP syntax
echo
echo "[CHECK] PHP syntax"

find backend api -type f -name '*.php' -print0 |
    xargs -0 -n 1 php -l

pass "PHP syntax checks completed."

# Shell syntax
echo
echo "[CHECK] Bash syntax"

find backend/bin -type f -name '*.sh' -exec bash -n {} \;

pass "Bash syntax checks completed."

# JavaScript syntax
echo
echo "[CHECK] JavaScript syntax"

if command -v node >/dev/null 2>&1; then
    find assets -type f -name '*.js' -print0 |
        xargs -0 -r -n 1 node --check

    pass "JavaScript syntax checks completed."
else
    echo "[WARN] Node.js not installed; JavaScript syntax check skipped."
fi

# Release audit
echo
echo "[CHECK] Static release audit"
php backend/bin/audit.php

# Deployment infrastructure
echo
echo "[CHECK] Deployment infrastructure"
bash backend/bin/test-deployment-infrastructure.sh

# Full integration tests
echo
echo "[CHECK] End-to-end integration suite"
bash backend/bin/test-end-to-end.sh

echo
echo "=========================================="
echo " RELEASE CANDIDATE SUMMARY"
echo " ALL RELEASE CHECKS PASSED"
echo "=========================================="
