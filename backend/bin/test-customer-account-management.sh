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

PORT=18104
BASE="http://127.0.0.1:$PORT"
STORAGE="$ROOT/backend/storage"

ADMIN_COOKIE="$STORAGE/.customer-admin-cookie"
CUSTOMER_COOKIE="$STORAGE/.customer-user-cookie"
RESPONSE="$STORAGE/.customer-account-response.json"
LOG="$STORAGE/.customer-account-server.log"

STAMP="$(date +%s)-$$"
ADMIN_EMAIL="customer-admin-$STAMP@example.com"
CUSTOMER_EMAIL="customer-user-$STAMP@example.com"

ADMIN_PASSWORD="QMenuFy-Customer-Admin-2026!"
CUSTOMER_PASSWORD="QMenuFy-Customer-User-2026!"

SERVER_PID=""
LAST_STATUS=""
ADMIN_ID=""
CUSTOMER_ID=""
RESTAURANT_ID=""

mkdir -p "$STORAGE"
: > "$ADMIN_COOKIE"
: > "$CUSTOMER_COOKIE"

cleanup() {
    if [[ -n "$SERVER_PID" ]]; then
        kill "$SERVER_PID" 2>/dev/null || true
        wait "$SERVER_PID" 2>/dev/null || true
    fi

    mariadb -h 127.0.0.1 -P 3306 \
        -u qmenufy -pqmenufy qmenufy \
        -e "
        DELETE FROM restaurants
        WHERE id = ${RESTAURANT_ID:-0};

        DELETE FROM platform_admins
        WHERE user_id IN (
            SELECT id FROM users WHERE email = '$ADMIN_EMAIL'
        );

        DELETE FROM users
        WHERE email IN ('$ADMIN_EMAIL', '$CUSTOMER_EMAIL');
        " >/dev/null 2>&1 || true

    rm -f "$ADMIN_COOKIE" "$CUSTOMER_COOKIE" "$RESPONSE" "$LOG"
}

trap cleanup EXIT

echo "=========================================="
echo " QMenuFy v1.0.4 CUSTOMER ACCOUNT TEST"
echo "=========================================="

HASH="$(php -r 'echo password_hash($argv[1], PASSWORD_DEFAULT);' "$ADMIN_PASSWORD")"

mariadb -h 127.0.0.1 -P 3306 \
    -u qmenufy -pqmenufy qmenufy \
    -e "
    INSERT INTO users (name, email, password_hash)
    VALUES ('Customer Test Admin', '$ADMIN_EMAIL', '$HASH');

    INSERT INTO platform_admins (user_id)
    SELECT id FROM users WHERE email = '$ADMIN_EMAIL';
    "

ADMIN_ID="$(mariadb -h 127.0.0.1 -P 3306 \
    -u qmenufy -pqmenufy qmenufy -N \
    -e "SELECT id FROM users WHERE email='$ADMIN_EMAIL' LIMIT 1;")"

php -S "127.0.0.1:$PORT" -t "$ROOT" > "$LOG" 2>&1 &
SERVER_PID=$!

READY=0
for i in $(seq 1 30); do
    if curl -fsS "$BASE/api/auth/csrf.php" \
        -o /dev/null 2>/dev/null; then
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
    local cookie="$1"
    local method="$2"
    local path="$3"
    local payload="${4:-}"
    local csrf="${5:-}"

    local args=(
        -sS --max-time 15
        -b "$cookie" -c "$cookie"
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
    python - "$RESPONSE" "$1" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding="utf-8"))
value = data
for key in sys.argv[2].split("."):
    value = value[int(key)] if key.isdigit() else value[key]
print(value if value is not None else "")
PY
}

payload() {
    python - "$@" <<'PY'
import json, sys
args = sys.argv[1:]
print(json.dumps(dict(zip(args[::2], args[1::2]))))
PY
}

# ADMIN LOGIN

request "$ADMIN_COOKIE" GET "/api/auth/csrf.php"
expect 200 "Admin CSRF endpoint"
ADMIN_TOKEN="$(json_value data.csrf_token)"

LOGIN="$(payload email "$ADMIN_EMAIL" password "$ADMIN_PASSWORD")"
request "$ADMIN_COOKIE" POST "/api/auth/login.php" "$LOGIN" "$ADMIN_TOKEN"
expect 200 "Platform admin login"
ADMIN_TOKEN="$(json_value data.csrf_token)"

# CREATE CUSTOMER AND RESTAURANT

CUSTOMER_PASSWORD_HASH="$CUSTOMER_PASSWORD"

ONBOARD="$(payload \
    owner_name "Customer Test User" \
    owner_email "$CUSTOMER_EMAIL" \
    password "$CUSTOMER_PASSWORD_HASH" \
    restaurant_name "Customer Test Restaurant $STAMP")"

request "$ADMIN_COOKIE" POST "/api/platform/onboard.php" "$ONBOARD" "$ADMIN_TOKEN"
expect 201 "Create customer and restaurant"

CUSTOMER_ID="$(json_value data.user.id)"
RESTAURANT_ID="$(json_value data.restaurant.id)"

[[ -n "$CUSTOMER_ID" && -n "$RESTAURANT_ID" ]] || {
    echo "[FAIL] Onboarding IDs missing."
    exit 1
}

# CUSTOMER DATA MUST BE AVAILABLE TO PLATFORM

request "$ADMIN_COOKIE" GET "/api/platform/restaurants.php"
expect 200 "Platform restaurant listing"

python - "$RESPONSE" "$CUSTOMER_ID" <<'PY'
import json, sys

data = json.load(open(sys.argv[1], encoding="utf-8"))
items = data.get("data", {}).get("restaurants", [])
customer_id = str(sys.argv[2])

matches = [
    item for item in items
    if str(item.get("owner_user_id")) == customer_id
]

if len(matches) != 1:
    raise SystemExit("[FAIL] Customer account information missing from platform listing.")

item = matches[0]

if item.get("owner_status") != "active":
    raise SystemExit("[FAIL] New customer account should be active.")

print("[PASS] Platform listing exposes customer account status")
PY

# CUSTOMER LOGIN

request "$CUSTOMER_COOKIE" GET "/api/auth/csrf.php"
expect 200 "Customer CSRF endpoint"
CUSTOMER_TOKEN="$(json_value data.csrf_token)"

CUSTOMER_LOGIN="$(payload email "$CUSTOMER_EMAIL" password "$CUSTOMER_PASSWORD")"
request "$CUSTOMER_COOKIE" POST "/api/auth/login.php" "$CUSTOMER_LOGIN" "$CUSTOMER_TOKEN"
expect 200 "Customer can log in before suspension"

# SUSPEND CUSTOMER

UPDATE="$(payload status inactive)"
request "$ADMIN_COOKIE" PATCH \
    "/api/platform/customer.php?id=$CUSTOMER_ID" \
    "$UPDATE" "$ADMIN_TOKEN"
expect 200 "Platform admin suspends customer account"

# EXISTING SESSION MUST BE REVOKED

request "$CUSTOMER_COOKIE" GET "/api/auth/me.php"
expect 401 "Suspended customer session is invalidated"

# NEW LOGIN MUST BE REJECTED

request "$CUSTOMER_COOKIE" GET "/api/auth/csrf.php"
expect 200 "Customer receives fresh CSRF after session invalidation"
CUSTOMER_TOKEN="$(json_value data.csrf_token)"

request "$CUSTOMER_COOKIE" POST "/api/auth/login.php" \
    "$CUSTOMER_LOGIN" "$CUSTOMER_TOKEN"
expect 401 "Suspended customer cannot log in"

# REACTIVATE CUSTOMER

UPDATE="$(payload status active)"
request "$ADMIN_COOKIE" PATCH \
    "/api/platform/customer.php?id=$CUSTOMER_ID" \
    "$UPDATE" "$ADMIN_TOKEN"
expect 200 "Platform admin reactivates customer account"

request "$CUSTOMER_COOKIE" GET "/api/auth/csrf.php"
expect 200 "Customer CSRF after reactivation"
CUSTOMER_TOKEN="$(json_value data.csrf_token)"

request "$CUSTOMER_COOKIE" POST "/api/auth/login.php" \
    "$CUSTOMER_LOGIN" "$CUSTOMER_TOKEN"
expect 200 "Reactivated customer can log in"

# INVALID STATUS MUST BE REJECTED

UPDATE="$(payload status suspended)"
request "$ADMIN_COOKIE" PATCH \
    "/api/platform/customer.php?id=$CUSTOMER_ID" \
    "$UPDATE" "$ADMIN_TOKEN"
expect 422 "Unsupported customer status rejected"

# PLATFORM ADMIN MUST NOT BE SUSPENDED THROUGH THIS ENDPOINT

UPDATE="$(payload status inactive)"
request "$ADMIN_COOKIE" PATCH \
    "/api/platform/customer.php?id=$ADMIN_ID" \
    "$UPDATE" "$ADMIN_TOKEN"
expect 403 "Platform admin account cannot be suspended"

ADMIN_STATUS="$(mariadb -h 127.0.0.1 -P 3306 \
    -u qmenufy -pqmenufy qmenufy -N \
    -e "SELECT status FROM users WHERE id=$ADMIN_ID;")"

[[ "$ADMIN_STATUS" == "active" ]] || {
    echo "[FAIL] Platform administrator status changed unexpectedly."
    exit 1
}

echo "[PASS] Platform administrator remains active"

# ACTIVITY LOG

ACTIVITY_COUNT="$(mariadb -h 127.0.0.1 -P 3306 \
    -u qmenufy -pqmenufy qmenufy -N \
    -e "SELECT COUNT(*) FROM platform_activity_logs
        WHERE actor_user_id=$ADMIN_ID
          AND action='Customer account status changed';")"

[[ "$ACTIVITY_COUNT" == "2" ]] || {
    echo "[FAIL] Customer status changes were not fully logged."
    exit 1
}

echo "[PASS] Suspension and reactivation recorded in Activity Log"

echo
echo "=========================================="
echo " CUSTOMER ACCOUNT TEST SUMMARY"
echo " ALL TESTS PASSED"
echo "=========================================="
