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

PORT=18089
BASE="http://127.0.0.1:$PORT"
STORAGE="$ROOT/backend/storage"
COOKIE="$STORAGE/.account-test-cookie"
RESPONSE="$STORAGE/.account-test-response.json"
LOG="$STORAGE/.account-test-server.log"

STAMP="$(date +%s)-$$"
EMAIL="account-test-$STAMP@example.com"
PASSWORD="QMenuFy-Account-Test-2026!"
NEW_PASSWORD="QMenuFy-New-Password-2026!"
NAME="Account Security Test"
UPDATED_NAME="Updated Account Name"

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

    rm -f "$COOKIE" "$RESPONSE" "$LOG"
}

trap cleanup EXIT
: > "$COOKIE"

echo "========================================"
echo " QMenuFy v0.8.9 ACCOUNT SECURITY TEST"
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
        echo "SERVER LOG:"
        cat "$LOG"
        exit 1
    fi

    echo "[PASS] $label"
}

json_value() {
    python - "$RESPONSE" "$@" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding="utf-8"))
value = data
for path in sys.argv[2:]:
    for key in path.split("."):
        value = value[key]
print(value if value is not None else "")
PY
}

make_payload() {
    python - "$@" <<'PY'
import json, sys
keys = sys.argv[1::2]
values = sys.argv[2::2]
print(json.dumps(dict(zip(keys, values))))
PY
}

# 1. CSRF
request GET "/api/auth/csrf.php"
expect 200 "CSRF endpoint"
TOKEN="$(json_value data csrf_token)"

# 2. Register temporary user
PAYLOAD="$(make_payload name "$NAME" email "$EMAIL" password "$PASSWORD")"
request POST "/api/auth/register.php" "$PAYLOAD" "$TOKEN"
expect 201 "Temporary account registration"

# Clear only failed login attempts from the local test server IP.
echo "[INFO] Reset local test IP login attempts"
mariadb -h 127.0.0.1 -P 3306 \
    -u qmenufy -pqmenufy qmenufy \
    -e "DELETE FROM auth_attempts
        WHERE action = 'login'
          AND ip_hash = SHA2('127.0.0.1', 256);" >/dev/null

# 3. Login
PAYLOAD="$(make_payload email "$EMAIL" password "$PASSWORD")"
request POST "/api/auth/login.php" "$PAYLOAD" "$TOKEN"
expect 200 "Initial account login"
TOKEN="$(json_value data csrf_token)"

# 4. Reject profile update with wrong current password
PAYLOAD="$(make_payload name "$UPDATED_NAME" current_password "Wrong-Password-2026!")"
request PATCH "/api/auth/profile.php" "$PAYLOAD" "$TOKEN"
expect 403 "Profile update rejects incorrect current password"

# 5. Accept profile update with correct current password
PAYLOAD="$(make_payload name "$UPDATED_NAME" current_password "$PASSWORD")"
request PATCH "/api/auth/profile.php" "$PAYLOAD" "$TOKEN"
expect 200 "Profile name update"

UPDATED="$(json_value data.user.name)"
[[ "$UPDATED" == "$UPDATED_NAME" ]] || {
    echo "[FAIL] Updated profile name was not returned."
    exit 1
}
echo "[PASS] Updated profile name returned"

# Reset only local test IP password attempts.
# This prevents previous test runs from contaminating the result.
reset_password_test_attempts() {
    mariadb -h 127.0.0.1 -P 3306 \
        -u qmenufy -pqmenufy qmenufy \
        -e "DELETE FROM auth_attempts
            WHERE action = 'password'
              AND ip_hash = SHA2('127.0.0.1', 256);" >/dev/null
}

reset_password_test_attempts

# 6. Reject password change with wrong current password
PAYLOAD="$(make_payload current_password "Wrong-Password-2026!" new_password "$NEW_PASSWORD")"
request POST "/api/auth/password.php" "$PAYLOAD" "$TOKEN"
expect 403 "Password change rejects incorrect current password"

# 7. Reject password reuse
PAYLOAD="$(make_payload current_password "$PASSWORD" new_password "$PASSWORD")"
request POST "/api/auth/password.php" "$PAYLOAD" "$TOKEN"
expect 422 "Password reuse rejected"

# Clear deliberate negative-test attempts before testing a valid change.
reset_password_test_attempts

# 8. Change password
PAYLOAD="$(make_payload current_password "$PASSWORD" new_password "$NEW_PASSWORD")"
request POST "/api/auth/password.php" "$PAYLOAD" "$TOKEN"
expect 200 "Password changed successfully"

NEW_TOKEN="$(json_value data.csrf_token)"
[[ -n "$NEW_TOKEN" ]] || {
    echo "[FAIL] New CSRF token missing after password change."
    exit 1
}
echo "[PASS] Fresh CSRF token issued after password change"

# 9. Existing session remains authenticated
request GET "/api/auth/me.php"
expect 200 "Session remains authenticated after password change"

CURRENT_NAME="$(json_value data.user.name)"
[[ "$CURRENT_NAME" == "$UPDATED_NAME" ]] || {
    echo "[FAIL] Profile name did not persist."
    exit 1
}
echo "[PASS] Profile name persisted"


# 10. Old password no longer works
PAYLOAD="$(make_payload email "$EMAIL" password "$PASSWORD")"
request POST "/api/auth/login.php" "$PAYLOAD" "$NEW_TOKEN"
expect 401 "Old password rejected"

# 11. New password works
PAYLOAD="$(make_payload email "$EMAIL" password "$NEW_PASSWORD")"
request POST "/api/auth/login.php" "$PAYLOAD" "$NEW_TOKEN"
expect 200 "New password accepted"

echo
echo "========================================"
echo " ACCOUNT SECURITY TEST SUMMARY"
echo " ALL TESTS PASSED"
echo "========================================"
