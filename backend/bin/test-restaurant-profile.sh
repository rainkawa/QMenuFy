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

PORT=18085
BASE="http://127.0.0.1:$PORT"
STORAGE="$ROOT/backend/storage"

mkdir -p "$STORAGE"

COOKIE="$STORAGE/.profile-test-cookie"
RESPONSE="$STORAGE/.profile-test-response.json"
LOG="$STORAGE/.profile-test-server.log"

STAMP="$(date +%s)-$$"
EMAIL="profile-test-$STAMP@example.com"
PASSWORD="QMenuFy-Profile-Test-2026!"
NAME="QMenuFy Profile Test"

SERVER_PID=""

cleanup() {
    if [[ -n "$SERVER_PID" ]]; then
        kill "$SERVER_PID" 2>/dev/null || true
        wait "$SERVER_PID" 2>/dev/null || true
    fi

    # Remove only the explicitly marked test restaurant and its user.
    mariadb -h 127.0.0.1 -P 3306 \
        -u qmenufy -pqmenufy qmenufy \
        -e "DELETE FROM restaurants
            WHERE id IN (
                SELECT restaurant_id FROM restaurant_users
                WHERE user_id IN (
                    SELECT id FROM users WHERE email='$EMAIL'
                )
            );
            DELETE FROM users WHERE email='$EMAIL';" \
        >/dev/null 2>&1 || true

    rm -f "$COOKIE" "$RESPONSE" "$LOG"
}

trap cleanup EXIT

: > "$COOKIE"

echo "======================================"
echo " QMenuFy v0.8.5 RESTAURANT PROFILE TEST"
echo "======================================"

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
        --max-time 15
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
    python -c '
import json, sys
data = json.load(open(sys.argv[1]))
value = data
for key in sys.argv[2:]:
    value = value[key]
if value is None:
    print("")
elif isinstance(value, (dict, list)):
    print(json.dumps(value))
else:
    print(value)
' "$RESPONSE" "$@"
}

json_payload() {
    python -c '
import json, sys
print(json.dumps(json.loads(sys.argv[1])))
' "$1"
}

# 1. CSRF
request GET "/api/auth/csrf.php"
expect 200 "CSRF endpoint"

TOKEN="$(json_value data csrf_token)"

if [[ -z "$TOKEN" ]]; then
    echo "[FAIL] CSRF token is empty."
    exit 1
fi

# 2. Register test account
PAYLOAD="$(python -c '
import json, sys
print(json.dumps({
    "name": sys.argv[1],
    "email": sys.argv[2],
    "password": sys.argv[3]
}))
' "$NAME" "$EMAIL" "$PASSWORD")"

request POST "/api/auth/register.php" "$PAYLOAD" "$TOKEN"
expect 201 "Test account registration"

# 3. Login
LOGIN_PAYLOAD="$(python -c '
import json, sys
print(json.dumps({
    "email": sys.argv[1],
    "password": sys.argv[2]
}))
' "$EMAIL" "$PASSWORD")"

request POST "/api/auth/login.php" "$LOGIN_PAYLOAD" "$TOKEN"
expect 200 "Test account login"

TOKEN="$(json_value data csrf_token)"

# 4. Create restaurant
CREATE_PAYLOAD='{"name":"Profile Test Restaurant"}'

request POST "/api/restaurants/" "$CREATE_PAYLOAD" "$TOKEN"
expect 201 "Restaurant creation"

RESTAURANT_ID="$(json_value data restaurant id)"

if [[ ! "$RESTAURANT_ID" =~ ^[0-9]+$ ]]; then
    echo "[FAIL] Invalid restaurant ID returned."
    cat "$RESPONSE"
    exit 1
fi

# 5. Update restaurant profile
PROFILE_PAYLOAD='{
  "name":"Updated Profile Restaurant",
  "email":"contact@example.com",
  "phone":"+38349123456",
  "description":"Restaurant profile integration test",
  "address":"Prishtina",
  "website":"https://example.com"
}'

request PATCH "/api/restaurants/item.php?id=$RESTAURANT_ID" "$PROFILE_PAYLOAD" "$TOKEN"
expect 200 "Restaurant profile update"

# 6. Read profile
request GET "/api/restaurants/item.php?id=$RESTAURANT_ID"
expect 200 "Restaurant profile retrieval"

python - "$RESPONSE" <<'PY'
import json, sys

data = json.load(open(sys.argv[1]))
restaurant = data.get("data", {}).get("restaurant", {})

expected = {
    "name": "Updated Profile Restaurant",
    "email": "contact@example.com",
    "phone": "+38349123456",
    "description": "Restaurant profile integration test",
    "address": "Prishtina",
    "website": "https://example.com",
}

for key, value in expected.items():
    actual = restaurant.get(key)
    if actual != value:
        print(f"[FAIL] {key}: expected {value!r}, got {actual!r}")
        raise SystemExit(1)

print("[PASS] All restaurant profile fields persisted")
PY

# 7. Reject invalid email
request PATCH "/api/restaurants/item.php?id=$RESTAURANT_ID" \
    '{"email":"not-an-email"}' "$TOKEN"
expect 422 "Invalid email rejected"

# 8. Reject unsafe website scheme
request PATCH "/api/restaurants/item.php?id=$RESTAURANT_ID" \
    '{"website":"javascript:alert(1)"}' "$TOKEN"
expect 422 "Unsafe website scheme rejected"

# 9. Update public slug
EXPECTED_SLUG="profile-test-$STAMP"

request PATCH "/api/restaurants/item.php?id=$RESTAURANT_ID" \
    "{\"slug\":\"$EXPECTED_SLUG\"}" "$TOKEN"
expect 200 "Restaurant slug update"

request GET "/api/restaurants/item.php?id=$RESTAURANT_ID"
expect 200 "Restaurant slug retrieval"

SLUG="$(json_value data restaurant slug)"

if [[ "$SLUG" != "$EXPECTED_SLUG" ]]; then
    echo "[FAIL] Restaurant slug mismatch."
    echo "Expected: $EXPECTED_SLUG"
    echo "Received: $SLUG"
    exit 1
fi

echo "[PASS] Public restaurant slug persisted"

# 10. Archive test restaurant
request DELETE "/api/restaurants/item.php?id=$RESTAURANT_ID" "" "$TOKEN"
expect 200 "Restaurant archive"

echo
echo "======================================"
echo " RESTAURANT PROFILE TEST SUMMARY"
echo " ALL TESTS PASSED"
echo "======================================"
