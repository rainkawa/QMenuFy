#!/data/data/com.termux/files/usr/bin/bash

set -Eeuo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

for cmd in php curl python mariadb; do
    command -v "$cmd" >/dev/null 2>&1 || {
        echo "[FAIL] Missing command: $cmd"
        exit 1
    }
done

mkdir -p backend/storage

PORT=18098
BASE="http://127.0.0.1:$PORT"
RESPONSE="$ROOT/backend/storage/.e2e-health.json"
LOG="$ROOT/backend/storage/.e2e-health-server.log"
SERVER_PID=""

cleanup() {
    if [[ -n "$SERVER_PID" ]]; then
        kill "$SERVER_PID" 2>/dev/null || true
        wait "$SERVER_PID" 2>/dev/null || true
    fi

    rm -f "$RESPONSE" "$LOG"
}
trap cleanup EXIT

echo "=========================================="
echo " QMenuFy v1.0.3.1 END-TO-END TEST SUITE"
echo "=========================================="

# 1. Database connectivity
echo
echo "[1/4] Database connectivity"

mariadb -h 127.0.0.1 -P 3306 \
    -u qmenufy -pqmenufy qmenufy \
    -N -e "SELECT 1;" | grep -qx "1"

echo "[PASS] MariaDB connection"

# 2. Health endpoint
echo
echo "[2/4] Application health endpoint"

QMENUFY_ALLOW_PUBLIC_REGISTRATION=1 php -S "127.0.0.1:$PORT" -t "$ROOT" > "$LOG" 2>&1 &
SERVER_PID=$!

READY=0

for i in $(seq 1 30); do
    if curl -fsS "$BASE/api/health.php" -o "$RESPONSE" 2>/dev/null; then
        READY=1
        break
    fi
    sleep 0.3
done

if [[ "$READY" != "1" ]]; then
    echo "[FAIL] Health endpoint did not respond."
    cat "$LOG"
    exit 1
fi

python - "$RESPONSE" <<'PY'
import json
import sys

data = json.load(open(sys.argv[1], encoding="utf-8"))
payload = data.get("data", {})

checks = {
    "Application name": payload.get("application") == "QMenuFy",
    "Release version": payload.get("version") == "1.0.3.1",
    "Application status": payload.get("status") == "operational",
    "Database status": payload.get("database") == "connected",
}

for label, passed in checks.items():
    if not passed:
        print(f"[FAIL] {label}")
        print(json.dumps(data, indent=2))
        raise SystemExit(1)
    print(f"[PASS] {label}")
PY

kill "$SERVER_PID" 2>/dev/null || true
wait "$SERVER_PID" 2>/dev/null || true
SERVER_PID=""

# 3. Integration tests
echo
echo "[3/4] Authentication and business workflows"

TESTS=(
    "backend/bin/test-access-control.sh"
    "backend/bin/test-security-finalization.sh"
    "backend/bin/test-platform-onboarding.sh"
    "backend/bin/test-auth.sh"
    "backend/bin/test-restaurant-profile.sh"
    "backend/bin/test-menu-integration.sh"
    "backend/bin/test-account-security.sh"
    "backend/bin/test-security-hardening.sh"
)

for test_file in "${TESTS[@]}"; do
    if [[ ! -f "$test_file" ]]; then
        echo "[FAIL] Missing integration test: $test_file"
        exit 1
    fi

    echo
    echo "------------------------------------------"
    echo "Running: $test_file"
    echo "------------------------------------------"

    bash "$test_file"
done

# 4. PHP syntax and release audit
echo
echo "[4/4] PHP syntax and release audit"

find backend api -type f -name '*.php' -print0 |
    xargs -0 -n 1 php -l

php backend/bin/audit.php

echo
echo "=========================================="
echo " END-TO-END TEST SUMMARY"
echo " ALL TESTS PASSED"
echo "=========================================="
