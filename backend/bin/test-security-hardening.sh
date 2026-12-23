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

PORT=18091
BASE="http://127.0.0.1:$PORT"
STORAGE="$ROOT/backend/storage"
COOKIE="$STORAGE/.security-test-cookie"
RESPONSE="$STORAGE/.security-test-response.json"
HEADERS="$STORAGE/.security-test-headers.txt"
LOG="$STORAGE/.security-test-server.log"

STAMP="$(date +%s)-$$"
EMAIL="security-test-$STAMP@example.com"
PASSWORD="QMenuFy-Security-Test-2026!"
NAME="Security Hardening Test"
SERVER_PID=""
LAST_STATUS=""

cleanup() {
    if [[ -n "$SERVER_PID" ]]; then
        kill "$SERVER_PID" 2>/dev/null || true
        wait "$SERVER_PID" 2>/dev/null || true
    fi

    mariadb -h 127.0.0.1 -P 3306 \
        -u qmenufy -pqmenufy qmenufy \
        -e "DELETE FROM users WHERE email='$EMAIL';" \
        >/dev/null 2>&1 || true

    rm -f "$COOKIE" "$RESPONSE" "$HEADERS" "$LOG"
}
trap cleanup EXIT
: > "$COOKIE"

echo "========================================"
echo " QMenuFy v0.9.1 SECURITY HARDENING TEST"
echo "========================================"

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
        -sS --max-time 15
        -b "$COOKIE" -c "$COOKIE"
        -o "$RESPONSE"
        -w "%{http_code}"
        -X "$method"
    )

    if [[ -n "$payload" ]]; then
        args+=(-H "Content-Type: application/json" --data "$payload")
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
        echo "[FAIL] $label — expected HTTP $expected, got $LAST_STATUS"
        cat "$RESPONSE"
        echo
        cat "$LOG"
        exit 1
    fi

    echo "[PASS] $label"
}

json_value() {
    python -c '
import json, sys
value = json.load(open(sys.argv[1], encoding="utf-8"))
for key in sys.argv[2].split("."):
    value = value[key]
print(value)
' "$RESPONSE" "$1"
}

make_payload() {
    python -c '
import json, sys
args = sys.argv[1:]
print(json.dumps(dict(zip(args[::2], args[1::2]))))
' "$@"
}

cookie_value() {
    awk -F '\t' '
    /^#HttpOnly_/ { sub(/^#HttpOnly_/, "") }
    !/^#/ && $6 == "QMENUFY_SESSION" { print $7; found=1 }
    END { if (!found) exit 1 }
    ' "$COOKIE"
}

# 1. Security headers and initial cookie
curl -sS -b "$COOKIE" -c "$COOKIE" \
    -D "$HEADERS" -o "$RESPONSE" "$BASE/api/auth/csrf.php"

for header in \
    "X-Content-Type-Options: nosniff" \
    "X-Frame-Options: DENY" \
    "X-Permitted-Cross-Domain-Policies: none" \
    "Referrer-Policy: strict-origin-when-cross-origin" \
    "Cross-Origin-Opener-Policy: same-origin" \
    "Cross-Origin-Resource-Policy: same-origin"
do
    if grep -qi "^$header" "$HEADERS"; then
        echo "[PASS] Security header: $header"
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

TOKEN="$(json_value data.csrf_token)"
INITIAL_SESSION="$(cookie_value)"

# 2. Timeout constants
php -r '
require "backend/src/Auth.php";
if (
    \QMenuFy\Auth::SESSION_IDLE_TIMEOUT !== 1800
    || \QMenuFy\Auth::SESSION_ABSOLUTE_TIMEOUT !== 43200
) {
    exit(1);
}
echo "[PASS] Session timeout configuration\n";
' || { echo "[FAIL] Session timeout constants"; exit 1; }

# 3. Registration
PAYLOAD="$(make_payload name "$NAME" email "$EMAIL" password "$PASSWORD")"
request POST "/api/auth/register.php" "$PAYLOAD" "$TOKEN"
expect 201 "Test account registration"

# 4. Login and session rotation
PAYLOAD="$(make_payload email "$EMAIL" password "$PASSWORD")"
request POST "/api/auth/login.php" "$PAYLOAD" "$TOKEN"
expect 200 "Authentication succeeds"

TOKEN="$(json_value data.csrf_token)"
AUTH_SESSION="$(cookie_value)"

if [[ "$INITIAL_SESSION" != "$AUTH_SESSION" ]]; then
    echo "[PASS] Session ID regenerated after login"
else
    echo "[FAIL] Session ID was not regenerated after login"
    exit 1
fi

# 5. Authenticated session
request GET "/api/auth/me.php"
expect 200 "Authenticated session"

# 6. CSRF rejection
request POST "/api/auth/logout.php"
expect 403 "Missing CSRF token rejected"

request GET "/api/auth/me.php"
expect 200 "Session preserved after rejected CSRF request"

# 7. Logout
request POST "/api/auth/logout.php" "" "$TOKEN"
expect 200 "CSRF-protected logout"

request GET "/api/auth/me.php"
expect 401 "Session invalidated after logout"

echo
echo "========================================"
echo " SECURITY HARDENING TEST SUMMARY"
echo " ALL TESTS PASSED"
echo "========================================"
