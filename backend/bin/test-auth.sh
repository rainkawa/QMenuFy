#!/data/data/com.termux/files/usr/bin/bash

set -Eeuo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

for cmd in php curl python mariadb; do
    if ! command -v "$cmd" >/dev/null 2>&1; then
        echo "[FAIL] Missing command: $cmd"
        exit 1
    fi
done

mkdir -p backend/storage

PORT=18082
BASE="http://127.0.0.1:$PORT"
COOKIE="$ROOT/backend/storage/.auth-test-cookie"
RESPONSE="$ROOT/backend/storage/.auth-test-response.json"
LOG="$ROOT/backend/storage/.auth-test-server.log"

EMAIL="auth-test-$(date +%s)-$$@example.com"
PASSWORD="QMenuFy-Auth-Test-2026!"
NAME="QMenuFy Auth Test"

SERVER_PID=""

cleanup() {
    if [[ -n "$SERVER_PID" ]]; then
        kill "$SERVER_PID" 2>/dev/null || true
        wait "$SERVER_PID" 2>/dev/null || true
    fi

    mariadb -h 127.0.0.1 -P 3306 \
        -u qmenufy -pqmenufy qmenufy \
        -e "DELETE FROM users WHERE email='$EMAIL';" \
        >/dev/null 2>&1 || true

    rm -f "$COOKIE" "$RESPONSE" "$LOG"
}

trap cleanup EXIT

: > "$COOKIE"

echo "================================"
echo " QMenuFy v0.8.2 AUTH TEST"
echo "================================"

QMENUFY_ALLOW_PUBLIC_REGISTRATION=1 php -S "127.0.0.1:$PORT" -t "$ROOT" > "$LOG" 2>&1 &
SERVER_PID=$!

READY=0

for i in $(seq 1 30); do
    if curl -fsS "$BASE/api/auth/csrf.php" -o /dev/null 2>/dev/null; then
        READY=1
        break
    fi
    sleep 0.3
done

if [[ "$READY" != "1" ]]; then
    echo "[FAIL] PHP server could not start."
    cat "$LOG"
    exit 1
fi

request() {
    local method="$1"
    local path="$2"
    local payload="${3:-}"
    local csrf="${4:-}"

    local args=(
        -sS
        --max-time 10
        -b "$COOKIE"
        -c "$COOKIE"
        -o "$RESPONSE"
        -w "%{http_code}"
        -X "$method"
    )

    if [[ -n "$payload" ]]; then
        args+=(
            -H "Content-Type: application/json"
            --data "$payload"
        )
    fi

    if [[ -n "$csrf" ]]; then
        args+=(-H "X-CSRF-Token: $csrf")
    fi

    LAST_STATUS="$(curl "${args[@]}" "$BASE$path")"
}

expect() {
    local expected="$1"
    local label="$2"

    if [[ "$LAST_STATUS" != "$expected" ]]; then
        echo "[FAIL] $label — expected $expected, got $LAST_STATUS"
        cat "$RESPONSE"
        exit 1
    fi

    echo "[PASS] $label"
}

get_csrf() {
    python -c '
import json, sys
data = json.load(open(sys.argv[1]))
print(data["data"]["csrf_token"])
' "$RESPONSE"
}

# 1. Initial CSRF token
request GET "/api/auth/csrf.php"
expect 200 "CSRF token endpoint"

TOKEN="$(get_csrf)"

# 2. Unauthorized access
request GET "/api/restaurants/index.php"
expect 401 "Unauthorized restaurant access blocked"

# 3. Registration
PAYLOAD="$(python -c '
import json, sys
print(json.dumps({
    "name": sys.argv[1],
    "email": sys.argv[2],
    "password": sys.argv[3]
}))
' "$NAME" "$EMAIL" "$PASSWORD")"

request POST "/api/auth/register.php" "$PAYLOAD" "$TOKEN"
expect 201 "User registration"

# 4. Duplicate email
request POST "/api/auth/register.php" "$PAYLOAD" "$TOKEN"
expect 409 "Duplicate email rejected"

# 5. Login
LOGIN_PAYLOAD="$(python -c '
import json, sys
print(json.dumps({
    "email": sys.argv[1],
    "password": sys.argv[2]
}))
' "$EMAIL" "$PASSWORD")"

request POST "/api/auth/login.php" "$LOGIN_PAYLOAD" "$TOKEN"
expect 200 "Valid login"

TOKEN="$(get_csrf)"

# 6. Authenticated session
request GET "/api/auth/me.php"
expect 200 "Authenticated session"

# 7. CSRF protection
request POST "/api/auth/logout.php"
expect 403 "Missing CSRF token rejected"

# Session must still exist
request GET "/api/auth/me.php"
expect 200 "Session preserved after rejected CSRF request"

# 8. Logout
request POST "/api/auth/logout.php" "" "$TOKEN"
expect 200 "Logout"

TOKEN="$(get_csrf)"

# 9. Session invalidation
request GET "/api/auth/me.php"
expect 401 "Session invalidated after logout"

# 10. Inactive user rejection
mariadb -h 127.0.0.1 -P 3306 \
    -u qmenufy -pqmenufy qmenufy \
    -e "UPDATE users SET status='inactive' WHERE email='$EMAIL';"

request POST "/api/auth/login.php" "$LOGIN_PAYLOAD" "$TOKEN"
expect 401 "Inactive account login rejected"

echo
echo "================================"
echo " AUTHENTICATION TEST SUMMARY"
echo " ALL TESTS PASSED"
echo "================================"
