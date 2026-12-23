#!/data/data/com.termux/files/usr/bin/bash

set -Eeuo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

for cmd in php curl grep git; do
    command -v "$cmd" >/dev/null 2>&1 || {
        echo "[FAIL] Missing command: $cmd"
        exit 1
    }
done

PORT=18101
BASE="http://127.0.0.1:$PORT"
STORAGE="$ROOT/backend/storage"
COOKIE="$STORAGE/.security-final-cookie"
RESPONSE="$STORAGE/.security-final-response.json"
HEADERS="$STORAGE/.security-final-headers.txt"
LOG="$STORAGE/.security-final-server.log"

SERVER_PID=""

cleanup() {
    if [[ -n "$SERVER_PID" ]]; then
        kill "$SERVER_PID" 2>/dev/null || true
        wait "$SERVER_PID" 2>/dev/null || true
    fi

    rm -f "$COOKIE" "$RESPONSE" "$HEADERS" "$LOG"
}

trap cleanup EXIT

mkdir -p "$STORAGE"
: > "$COOKIE"

echo "=========================================="
echo " QMenuFy v1.0.1 SECURITY FINALIZATION TEST"
echo "=========================================="

# Production mode must override the test registration flag.
APP_ENV=production \
QMENUFY_ALLOW_PUBLIC_REGISTRATION=1 \
php -S "127.0.0.1:$PORT" -t "$ROOT" > "$LOG" 2>&1 &
SERVER_PID=$!

READY=0
for i in $(seq 1 30); do
    if curl -fsS "$BASE/api/auth/csrf.php" \
        -o "$RESPONSE" 2>/dev/null; then
        READY=1
        break
    fi
    sleep 0.3
done

if [[ "$READY" != "1" ]]; then
    echo "[FAIL] PHP server did not start."
    cat "$LOG"
    exit 1
fi

expect_status() {
    local expected="$1"
    local actual="$2"
    local label="$3"

    if [[ "$actual" != "$expected" ]]; then
        echo "[FAIL] $label — expected HTTP $expected, got $actual"
        cat "$RESPONSE"
        echo
        cat "$LOG"
        exit 1
    fi

    echo "[PASS] $label"
}

# Security headers and session cookie.
curl -sS -b "$COOKIE" -c "$COOKIE" \
    -D "$HEADERS" -o "$RESPONSE" \
    "$BASE/api/auth/csrf.php"

for header in \
    "X-Content-Type-Options: nosniff" \
    "X-Frame-Options: DENY" \
    "X-Permitted-Cross-Domain-Policies: none" \
    "Referrer-Policy: strict-origin-when-cross-origin" \
    "Cross-Origin-Opener-Policy: same-origin" \
    "Cross-Origin-Resource-Policy: same-origin"
do
    if grep -qi "^$header" "$HEADERS"; then
        echo "[PASS] Header: $header"
    else
        echo "[FAIL] Missing security header: $header"
        cat "$HEADERS"
        exit 1
    fi
done

grep -Eiq '^Set-Cookie: QMENUFY_SESSION=.*HttpOnly' "$HEADERS" \
    || { echo "[FAIL] HttpOnly cookie flag missing"; exit 1; }
echo "[PASS] Session cookie HttpOnly"

grep -Eiq '^Set-Cookie: QMENUFY_SESSION=.*SameSite=Lax' "$HEADERS" \
    || { echo "[FAIL] SameSite cookie flag missing"; exit 1; }
echo "[PASS] Session cookie SameSite=Lax"

# Public registration must remain disabled in production,
# even when the test-only environment variable is enabled.
REGISTER_STATUS="$(
    curl -sS --max-time 15 \
        -b "$COOKIE" -c "$COOKIE" \
        -o "$RESPONSE" -w "%{http_code}" \
        -H "Content-Type: application/json" \
        -X POST \
        --data '{"name":"Blocked Test","email":"blocked@example.com","password":"QMenuFy-Test-Password-2026!"}' \
        "$BASE/api/auth/register.php"
)"

expect_status 403 "$REGISTER_STATUS" \
    "Production registration cannot be enabled by test override"

# Platform endpoints must reject unauthenticated visitors.
DASHBOARD_STATUS="$(
    curl -sS --max-time 15 \
        -b "$COOKIE" -c "$COOKIE" \
        -o "$RESPONSE" -w "%{http_code}" \
        "$BASE/api/platform/dashboard.php"
)"

expect_status 401 "$DASHBOARD_STATUS" \
    "Unauthenticated platform dashboard access rejected"

ONBOARD_STATUS="$(
    curl -sS --max-time 15 \
        -b "$COOKIE" -c "$COOKIE" \
        -o "$RESPONSE" -w "%{http_code}" \
        -H "Content-Type: application/json" \
        -X POST \
        --data '{}' \
        "$BASE/api/platform/onboard.php"
)"

expect_status 401 "$ONBOARD_STATUS" \
    "Unauthenticated customer creation rejected"

# Read-only endpoint must reject unsupported HTTP methods.
METHOD_STATUS="$(
    curl -sS --max-time 15 \
        -b "$COOKIE" -c "$COOKIE" \
        -o "$RESPONSE" -w "%{http_code}" \
        -X POST \
        "$BASE/api/platform/dashboard.php"
)"

expect_status 405 "$METHOD_STATUS" \
    "Platform dashboard rejects unsupported methods"

# No runtime storage artifacts may be tracked.
TRACKED_STORAGE="$(git ls-files -- backend/storage/)"

if [[ -n "$TRACKED_STORAGE" ]]; then
    echo "[FAIL] Runtime storage files are tracked by Git:"
    echo "$TRACKED_STORAGE"
    exit 1
fi

echo "[PASS] No runtime storage files are tracked by Git"

git check-ignore -q backend/storage/.security-final-cookie \
    || { echo "[FAIL] Runtime storage ignore rule missing"; exit 1; }

echo "[PASS] Runtime storage is excluded by Git"

echo
echo "=========================================="
echo " SECURITY FINALIZATION SUMMARY"
echo " ALL TESTS PASSED"
echo "=========================================="
