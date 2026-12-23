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

PORT=18083
BASE="http://127.0.0.1:$PORT"

COOKIE_A="$ROOT/backend/storage/.restaurant-test-a-cookie"
COOKIE_B="$ROOT/backend/storage/.restaurant-test-b-cookie"
RESPONSE="$ROOT/backend/storage/.restaurant-test-response.json"
LOG="$ROOT/backend/storage/.restaurant-test-server.log"

STAMP="$(date +%s)-$$"
EMAIL_A="restaurant-a-$STAMP@example.com"
EMAIL_B="restaurant-b-$STAMP@example.com"
PASSWORD="QMenuFy-Restaurant-Test-2026!"

SERVER_PID=""
LAST_STATUS=""

cleanup() {
    if [[ -n "$SERVER_PID" ]]; then
        kill "$SERVER_PID" 2>/dev/null || true
        wait "$SERVER_PID" 2>/dev/null || true
    fi

    mariadb -h 127.0.0.1 -P 3306 \
        -u qmenufy -pqmenufy qmenufy \
        -e "DELETE FROM users WHERE email IN ('$EMAIL_A','$EMAIL_B');" \
        >/dev/null 2>&1 || true

    rm -f "$COOKIE_A" "$COOKIE_B" "$RESPONSE" "$LOG"
}

trap cleanup EXIT

: > "$COOKIE_A"
: > "$COOKIE_B"

echo "========================================"
echo " QMenuFy v0.8.3 RESTAURANT TEST"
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
    local client="$1"
    local method="$2"
    local path="$3"
    local payload="${4:-}"
    local csrf="${5:-}"
    local cookie="$COOKIE_A"

    [[ "$client" == "B" ]] && cookie="$COOKIE_B"

    local args=(
        -sS --max-time 10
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
        echo "[FAIL] $label — expected $expected, got $LAST_STATUS"
        cat "$RESPONSE"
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
print(value)
PY
}

get_csrf() {
    json_value "data.csrf_token"
}

# --------------------------------------------------
# 1. Two independent user sessions
# --------------------------------------------------

request A GET "/api/auth/csrf.php"
expect 200 "User A CSRF session"
TOKEN_A="$(get_csrf)"

request B GET "/api/auth/csrf.php"
expect 200 "User B CSRF session"
TOKEN_B="$(get_csrf)"

request A POST "/api/auth/register.php" \
    "{\"name\":\"Restaurant Test A\",\"email\":\"$EMAIL_A\",\"password\":\"$PASSWORD\"}" \
    "$TOKEN_A"
expect 201 "Register user A"

request B POST "/api/auth/register.php" \
    "{\"name\":\"Restaurant Test B\",\"email\":\"$EMAIL_B\",\"password\":\"$PASSWORD\"}" \
    "$TOKEN_B"
expect 201 "Register user B"

request A POST "/api/auth/login.php" \
    "{\"email\":\"$EMAIL_A\",\"password\":\"$PASSWORD\"}" \
    "$TOKEN_A"
expect 200 "Login user A"
TOKEN_A="$(get_csrf)"

request B POST "/api/auth/login.php" \
    "{\"email\":\"$EMAIL_B\",\"password\":\"$PASSWORD\"}" \
    "$TOKEN_B"
expect 200 "Login user B"
TOKEN_B="$(get_csrf)"

# --------------------------------------------------
# 2. Multiple restaurants and slug uniqueness
# --------------------------------------------------

request A POST "/api/restaurants/" \
    '{"name":"Integration Bistro"}' "$TOKEN_A"
expect 201 "Create first restaurant for user A"
RESTAURANT_A1="$(json_value "data.restaurant.id")"
SLUG_A1="$(json_value "data.restaurant.slug")"

request A POST "/api/restaurants/" \
    '{"name":"Integration Bistro"}' "$TOKEN_A"
expect 201 "Create second restaurant for user A"
RESTAURANT_A2="$(json_value "data.restaurant.id")"
SLUG_A2="$(json_value "data.restaurant.slug")"

if [[ "$SLUG_A1" == "$SLUG_A2" ]]; then
    echo "[FAIL] Duplicate restaurant slugs were generated."
    exit 1
fi
echo "[PASS] Restaurant slugs are unique"

request B POST "/api/restaurants/" \
    '{"name":"Independent Restaurant"}' "$TOKEN_B"
expect 201 "Create restaurant for user B"
RESTAURANT_B="$(json_value "data.restaurant.id")"

request A GET "/api/restaurants/"
expect 200 "User A restaurant list"

COUNT_A="$(python - "$RESPONSE" <<'PY'
import json, sys
print(len(json.load(open(sys.argv[1]))["data"]["restaurants"]))
PY
)"
[[ "$COUNT_A" == "2" ]] || {
    echo "[FAIL] User A should have exactly two restaurants."
    exit 1
}
echo "[PASS] Multiple restaurants belong to user A"

request B GET "/api/restaurants/"
expect 200 "User B restaurant list"

COUNT_B="$(python - "$RESPONSE" <<'PY'
import json, sys
print(len(json.load(open(sys.argv[1]))["data"]["restaurants"]))
PY
)"
[[ "$COUNT_B" == "1" ]] || {
    echo "[FAIL] User B should have exactly one restaurant."
    exit 1
}
echo "[PASS] User B sees only their own restaurant"

# --------------------------------------------------
# 3. Restaurant ownership isolation
# --------------------------------------------------

request A GET "/api/restaurants/item.php?id=$RESTAURANT_A1"
expect 200 "Owner can read own restaurant"

request B GET "/api/restaurants/item.php?id=$RESTAURANT_A1"
expect 404 "Foreign restaurant details are hidden"

request B PATCH "/api/restaurants/item.php?id=$RESTAURANT_A1" \
    '{"name":"Unauthorized Rename"}' "$TOKEN_B"
expect 404 "Foreign restaurant update blocked"

request B DELETE "/api/restaurants/item.php?id=$RESTAURANT_A1" "" "$TOKEN_B"
expect 404 "Foreign restaurant archive blocked"

# --------------------------------------------------
# 4. Category ownership isolation
# --------------------------------------------------

request A POST "/api/categories/" \
    "{\"restaurant_id\":$RESTAURANT_A1,\"name\":\"Test Category\"}" "$TOKEN_A"
expect 201 "Create category in owned restaurant"
CATEGORY_A="$(json_value "data.category.id")"

request B GET "/api/categories/item.php?id=$CATEGORY_A"
expect 404 "Foreign category details are hidden"

request B POST "/api/categories/" \
    "{\"restaurant_id\":$RESTAURANT_A1,\"name\":\"Unauthorized Category\"}" "$TOKEN_B"
expect 404 "Foreign restaurant category creation blocked"

# --------------------------------------------------
# 5. Product ownership and category isolation
# --------------------------------------------------

request A POST "/api/products/" \
    "{\"restaurant_id\":$RESTAURANT_A1,\"category_id\":$CATEGORY_A,\"name\":\"Test Product\",\"price\":\"12.50\"}" \
    "$TOKEN_A"
expect 201 "Create product in owned restaurant"
PRODUCT_A="$(json_value "data.product.id")"

request B GET "/api/products/item.php?id=$PRODUCT_A"
expect 404 "Foreign product details are hidden"

request B PATCH "/api/products/item.php?id=$PRODUCT_A" \
    '{"name":"Unauthorized Product Edit"}' "$TOKEN_B"
expect 404 "Foreign product update blocked"

request B DELETE "/api/products/item.php?id=$PRODUCT_A" "" "$TOKEN_B"
expect 404 "Foreign product deletion blocked"

request B POST "/api/products/" \
    "{\"restaurant_id\":$RESTAURANT_A1,\"category_id\":$CATEGORY_A,\"name\":\"Foreign Product\",\"price\":\"5.00\"}" \
    "$TOKEN_B"
expect 404 "Foreign restaurant product creation blocked"

request B POST "/api/products/" \
    "{\"restaurant_id\":$RESTAURANT_B,\"category_id\":$CATEGORY_A,\"name\":\"Wrong Category Product\",\"price\":\"5.00\"}" \
    "$TOKEN_B"
expect 422 "Cross-restaurant category assignment blocked"

# --------------------------------------------------
# 6. Restaurant update and slug update
# --------------------------------------------------

request A PATCH "/api/restaurants/item.php?id=$RESTAURANT_A1" \
    '{"name":"Updated Integration Bistro","slug":"integration-renamed"}' \
    "$TOKEN_A"
expect 200 "Owner can update restaurant"

UPDATED_NAME="$(json_value "data.restaurant.name")"
UPDATED_SLUG="$(json_value "data.restaurant.slug")"

[[ "$UPDATED_NAME" == "Updated Integration Bistro" ]] || {
    echo "[FAIL] Restaurant name was not updated."
    exit 1
}
[[ "$UPDATED_SLUG" == "integration-renamed" ]] || {
    echo "[FAIL] Restaurant slug was not updated."
    exit 1
}
echo "[PASS] Restaurant profile and slug persisted"

# --------------------------------------------------
# 7. Staff role permissions
# --------------------------------------------------

mariadb -h 127.0.0.1 -P 3306 \
    -u qmenufy -pqmenufy qmenufy \
    -e "INSERT INTO restaurant_users (restaurant_id,user_id,role)
        SELECT $RESTAURANT_A1,id,'staff'
        FROM users WHERE email='$EMAIL_B';"

request B GET "/api/restaurants/item.php?id=$RESTAURANT_A1"
expect 200 "Staff member can read assigned restaurant"

request B PATCH "/api/restaurants/item.php?id=$RESTAURANT_A1" \
    '{"name":"Staff Unauthorized Edit"}' "$TOKEN_B"
expect 403 "Staff cannot edit restaurant profile"

request B PATCH "/api/categories/item.php?id=$CATEGORY_A" \
    '{"name":"Staff Unauthorized Category Edit"}' "$TOKEN_B"
expect 403 "Staff cannot manage categories"

# --------------------------------------------------
# 8. Archive preserves data
# --------------------------------------------------

request A DELETE "/api/restaurants/item.php?id=$RESTAURANT_A1" "" "$TOKEN_A"
expect 200 "Owner can archive restaurant"

request A GET "/api/restaurants/item.php?id=$RESTAURANT_A1"
expect 200 "Archived restaurant data remains accessible to owner"

ARCHIVE_STATUS="$(json_value "data.restaurant.status")"
[[ "$ARCHIVE_STATUS" == "archived" ]] || {
    echo "[FAIL] Restaurant status was not archived."
    exit 1
}
echo "[PASS] Archive preserves restaurant record"

request A GET "/api/public/menu.php?slug=$UPDATED_SLUG"
expect 404 "Archived restaurant public menu is unavailable"

echo
echo "========================================"
echo " RESTAURANT INTEGRATION TEST SUMMARY"
echo " ALL TESTS PASSED"
echo "========================================"
