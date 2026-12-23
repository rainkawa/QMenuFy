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

PORT=18100
BASE="http://127.0.0.1:$PORT"
STORAGE="$ROOT/backend/storage"
COOKIE="$STORAGE/.onboarding-cookie"
RESPONSE="$STORAGE/.onboarding-response.json"
LOG="$STORAGE/.onboarding-server.log"

STAMP="$(date +%s)-$$"
ADMIN_EMAIL="onboarding-admin-$STAMP@example.com"
CUSTOMER_EMAIL="onboarding-customer-$STAMP@example.com"
ADMIN_PASSWORD="QMenuFy-Onboarding-Admin-2026!"
CUSTOMER_PASSWORD="QMenuFy-Onboarding-Customer-2026!"
RESTAURANT_NAME="Onboarding Test $STAMP"

SERVER_PID=""
RESTAURANT_ID=""

cleanup() {
    if [[ -n "$SERVER_PID" ]]; then
        kill "$SERVER_PID" 2>/dev/null || true
        wait "$SERVER_PID" 2>/dev/null || true
    fi

    mariadb -h 127.0.0.1 -P 3306 \
        -u qmenufy -pqmenufy qmenufy \
        -e "DELETE FROM restaurants WHERE id=${RESTAURANT_ID:-0};
            DELETE FROM users
            WHERE email='$ADMIN_EMAIL'
               OR email='$CUSTOMER_EMAIL';" \
        >/dev/null 2>&1 || true

    rm -f "$COOKIE" "$RESPONSE" "$LOG"
}

trap cleanup EXIT

mkdir -p "$STORAGE"
: > "$COOKIE"

echo "=========================================="
echo " QMenuFy v1.0.0 PLATFORM ONBOARDING TEST"
echo "=========================================="

HASH="$(php -r 'echo password_hash($argv[1], PASSWORD_DEFAULT);' "$ADMIN_PASSWORD")"

mariadb -h 127.0.0.1 -P 3306 \
    -u qmenufy -pqmenufy qmenufy \
    -e "INSERT INTO users (name,email,password_hash)
        VALUES ('Onboarding Test Admin','$ADMIN_EMAIL','$HASH');
        INSERT INTO platform_admins (user_id)
        SELECT id FROM users WHERE email='$ADMIN_EMAIL';"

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
        echo "[FAIL] $label — expected $expected, got $LAST_STATUS"
        cat "$RESPONSE"
        echo
        cat "$LOG"
        exit 1
    fi

    echo "[PASS] $label"
}

json_value() {
    python - "$RESPONSE" "$1" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding="utf-8"))
value = data
for part in sys.argv[2].split("."):
    value = value[part]
print(value if value is not None else "")
PY
}

make_payload() {
    python - "$@" <<'PY'
import json, sys
args = sys.argv[1:]
print(json.dumps(dict(zip(args[::2], args[1::2]))))
PY
}

# Public registration must be disabled by default.
request GET "/api/auth/csrf.php"
expect 200 "CSRF endpoint"
TOKEN="$(json_value data.csrf_token)"

REGISTER_PAYLOAD="$(make_payload \
    name "Public Registration Test" \
    email "$CUSTOMER_EMAIL" \
    password "$CUSTOMER_PASSWORD")"

request POST "/api/auth/register.php" "$REGISTER_PAYLOAD" "$TOKEN"
expect 403 "Public registration disabled"

# Authenticate the temporary platform administrator.
LOGIN="$(make_payload email "$ADMIN_EMAIL" password "$ADMIN_PASSWORD")"
request POST "/api/auth/login.php" "$LOGIN" "$TOKEN"
expect 200 "Platform administrator login"

TOKEN="$(json_value data.csrf_token)"

# Create customer and restaurant together.
PAYLOAD="$(make_payload \
    owner_name "Onboarding Customer" \
    owner_email "$CUSTOMER_EMAIL" \
    password "$CUSTOMER_PASSWORD" \
    restaurant_name "$RESTAURANT_NAME" \
    restaurant_email "$CUSTOMER_EMAIL" \
    phone "+38349111111" \
    address "Prishtina")"

request POST "/api/platform/onboard.php" "$PAYLOAD" "$TOKEN"
expect 201 "Platform creates customer and restaurant"

CUSTOMER_ID="$(json_value data.user.id)"
RESTAURANT_ID="$(json_value data.restaurant.id)"
SLUG="$(json_value data.restaurant.slug)"

[[ -n "$CUSTOMER_ID" && -n "$RESTAURANT_ID" && -n "$SLUG" ]] || {
    echo "[FAIL] Created records were not returned."
    exit 1
}

echo "[PASS] User and restaurant IDs returned"

# Confirm the owner membership was created.
OWNER_COUNT="$(mariadb -h 127.0.0.1 -P 3306 \
    -u qmenufy -pqmenufy qmenufy -N \
    -e "SELECT COUNT(*) FROM restaurant_users
        WHERE user_id=$CUSTOMER_ID
          AND restaurant_id=$RESTAURANT_ID
          AND role='owner';")"

[[ "$OWNER_COUNT" == "1" ]] || {
    echo "[FAIL] Restaurant owner membership missing."
    exit 1
}

echo "[PASS] Customer assigned as restaurant owner"

# Duplicate email must not create another restaurant.
request POST "/api/platform/onboard.php" "$PAYLOAD" "$TOKEN"
expect 409 "Duplicate customer email rejected"

echo
echo "=========================================="
echo " PLATFORM ONBOARDING TEST SUMMARY"
echo " ALL TESTS PASSED"
echo "=========================================="
