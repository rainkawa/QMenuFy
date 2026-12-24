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

PORT=18102
BASE="http://127.0.0.1:$PORT"
STORAGE="$ROOT/backend/storage"

COOKIE_A="$STORAGE/.access-a-cookie"
COOKIE_B="$STORAGE/.access-b-cookie"
RESPONSE="$STORAGE/.access-test-response.json"
LOG="$STORAGE/.access-test-server.log"

STAMP="$(date +%s)-$$"

EMAIL_A="access-a-$STAMP@example.com"
EMAIL_B="access-b-$STAMP@example.com"

PASSWORD="QMenuFy-Access-Test-2026!"

SERVER_PID=""
LAST_STATUS=""

cleanup() {
    if [[ -n "$SERVER_PID" ]]; then
        kill "$SERVER_PID" 2>/dev/null || true
        wait "$SERVER_PID" 2>/dev/null || true
    fi

    mariadb -h 127.0.0.1 -P 3306 \
        -u qmenufy -pqmenufy qmenufy \
        -e "
        DELETE p FROM products p
        INNER JOIN restaurants r ON r.id = p.restaurant_id
        INNER JOIN restaurant_users ru ON ru.restaurant_id = r.id
        INNER JOIN users u ON u.id = ru.user_id
        WHERE u.email IN ('$EMAIL_A', '$EMAIL_B');

        DELETE c FROM categories c
        INNER JOIN restaurants r ON r.id = c.restaurant_id
        INNER JOIN restaurant_users ru ON ru.restaurant_id = r.id
        INNER JOIN users u ON u.id = ru.user_id
        WHERE u.email IN ('$EMAIL_A', '$EMAIL_B');

        DELETE ru FROM restaurant_users ru
        INNER JOIN users u ON u.id = ru.user_id
        WHERE u.email IN ('$EMAIL_A', '$EMAIL_B');

        DELETE FROM restaurants
        WHERE id NOT IN (
            SELECT restaurant_id FROM restaurant_users
        );

        DELETE FROM users
        WHERE email IN ('$EMAIL_A', '$EMAIL_B');
        " >/dev/null 2>&1 || true

    rm -f "$COOKIE_A" "$COOKIE_B" "$RESPONSE" "$LOG"
}

trap cleanup EXIT

: > "$COOKIE_A"
: > "$COOKIE_B"

echo "=========================================="
echo " QMenuFy v1.0.3 TENANT ISOLATION TEST"
echo "=========================================="

APP_ENV=development \
QMENUFY_ALLOW_PUBLIC_REGISTRATION=1 \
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
        echo "SERVER LOG:"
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

make_payload() {
    python - "$@" <<'PY'
import json, sys
args = sys.argv[1:]
print(json.dumps(dict(zip(args[::2], args[1::2]))))
PY
}

# --------------------------------------------------
# ACCOUNT A
# --------------------------------------------------

request "$COOKIE_A" GET "/api/auth/csrf.php"
expect 200 "Account A CSRF endpoint"
TOKEN_A="$(json_value data.csrf_token)"

PAYLOAD="$(make_payload \
    name "Access Test A" \
    email "$EMAIL_A" \
    password "$PASSWORD")"

request "$COOKIE_A" POST "/api/auth/register.php" "$PAYLOAD" "$TOKEN_A"
expect 201 "Create account A"

PAYLOAD="$(make_payload email "$EMAIL_A" password "$PASSWORD")"
request "$COOKIE_A" POST "/api/auth/login.php" "$PAYLOAD" "$TOKEN_A"
expect 200 "Login account A"
TOKEN_A="$(json_value data.csrf_token)"

request "$COOKIE_A" POST "/api/restaurants/" \
    '{"name":"Access Test Restaurant A"}' "$TOKEN_A"
expect 201 "Create restaurant A"
RESTAURANT_A="$(json_value data.restaurant.id)"

# --------------------------------------------------
# ACCOUNT B
# --------------------------------------------------

request "$COOKIE_B" GET "/api/auth/csrf.php"
expect 200 "Account B CSRF endpoint"
TOKEN_B="$(json_value data.csrf_token)"

PAYLOAD="$(make_payload \
    name "Access Test B" \
    email "$EMAIL_B" \
    password "$PASSWORD")"

request "$COOKIE_B" POST "/api/auth/register.php" "$PAYLOAD" "$TOKEN_B"
expect 201 "Create account B"

PAYLOAD="$(make_payload email "$EMAIL_B" password "$PASSWORD")"
request "$COOKIE_B" POST "/api/auth/login.php" "$PAYLOAD" "$TOKEN_B"
expect 200 "Login account B"
TOKEN_B="$(json_value data.csrf_token)"

request "$COOKIE_B" POST "/api/restaurants/" \
    '{"name":"Access Test Restaurant B"}' "$TOKEN_B"
expect 201 "Create restaurant B"
RESTAURANT_B="$(json_value data.restaurant.id)"

# --------------------------------------------------
# CREATE B'S PRIVATE CATEGORY AND PRODUCT
# --------------------------------------------------

PAYLOAD="$(make_payload \
    restaurant_id "$RESTAURANT_B" \
    name "Private Category B")"

request "$COOKIE_B" POST "/api/categories/" "$PAYLOAD" "$TOKEN_B"
expect 201 "Account B creates its category"
CATEGORY_B="$(json_value data.category.id)"

PAYLOAD="$(make_payload \
    restaurant_id "$RESTAURANT_B" \
    category_id "$CATEGORY_B" \
    name "Private Product B" \
    price "12.50")"

request "$COOKIE_B" POST "/api/products/" "$PAYLOAD" "$TOKEN_B"
expect 201 "Account B creates its product"
PRODUCT_B="$(json_value data.product.id)"

# --------------------------------------------------
# VERIFY NORMAL OWNER ACCESS
# --------------------------------------------------

request "$COOKIE_B" GET "/api/categories/?restaurant_id=$RESTAURANT_B"
expect 200 "Account B reads its own categories"

request "$COOKIE_B" GET "/api/products/?restaurant_id=$RESTAURANT_B"
expect 200 "Account B reads its own products"

# --------------------------------------------------
# TENANT ISOLATION
# --------------------------------------------------

request "$COOKIE_A" GET "/api/categories/?restaurant_id=$RESTAURANT_B"
expect 404 "Account A cannot list B's categories"

request "$COOKIE_A" GET "/api/products/?restaurant_id=$RESTAURANT_B"
expect 404 "Account A cannot list B's products"

request "$COOKIE_A" GET "/api/categories/item.php?id=$CATEGORY_B"
expect 404 "Account A cannot read B's category"

request "$COOKIE_A" PATCH "/api/categories/item.php?id=$CATEGORY_B" \
    '{"name":"Unauthorized Category Change"}' "$TOKEN_A"
expect 404 "Account A cannot modify B's category"

request "$COOKIE_A" GET "/api/products/item.php?id=$PRODUCT_B"
expect 404 "Account A cannot read B's product"

request "$COOKIE_A" PATCH "/api/products/item.php?id=$PRODUCT_B" \
    '{"name":"Unauthorized Product Change"}' "$TOKEN_A"
expect 404 "Account A cannot modify B's product"

# Confirm B's data remains unchanged.
request "$COOKIE_B" GET "/api/categories/item.php?id=$CATEGORY_B"
expect 200 "Account B retains category access"

CATEGORY_NAME="$(json_value data.category.name)"
[[ "$CATEGORY_NAME" == "Private Category B" ]] || {
    echo "[FAIL] B's category was unexpectedly changed."
    exit 1
}
echo "[PASS] B's category data remains unchanged"

request "$COOKIE_B" GET "/api/products/item.php?id=$PRODUCT_B"
expect 200 "Account B retains product access"

PRODUCT_NAME="$(json_value data.product.name)"
[[ "$PRODUCT_NAME" == "Private Product B" ]] || {
    echo "[FAIL] B's product was unexpectedly changed."
    exit 1
}
echo "[PASS] B's product data remains unchanged"

# --------------------------------------------------
# RESTAURANT RESOURCE ISOLATION
# --------------------------------------------------

request "$COOKIE_A" GET "/api/restaurants/item.php?id=$RESTAURANT_B"
expect 404 "Account A cannot read B's restaurant"

request "$COOKIE_A" PATCH "/api/restaurants/item.php?id=$RESTAURANT_B" \
    '{"name":"Unauthorized Restaurant Change"}' "$TOKEN_A"
expect 404 "Account A cannot update B's restaurant"

request "$COOKIE_A" DELETE "/api/restaurants/item.php?id=$RESTAURANT_B" \
    "" "$TOKEN_A"
expect 404 "Account A cannot archive B's restaurant"

request "$COOKIE_B" GET "/api/restaurants/item.php?id=$RESTAURANT_B"
expect 200 "Account B retains restaurant access"

RESTAURANT_STATUS="$(json_value data.restaurant.status)"
[[ "$RESTAURANT_STATUS" == "active" ]] || {
    echo "[FAIL] B's restaurant was unexpectedly modified."
    exit 1
}
echo "[PASS] B's restaurant remains active"

# --------------------------------------------------
# CATEGORY AND PRODUCT REORDER ISOLATION
# --------------------------------------------------

PAYLOAD="$(python - "$RESTAURANT_A" "$CATEGORY_B" <<'PYJSON'
import json, sys
print(json.dumps({
    "restaurant_id": int(sys.argv[1]),
    "category_ids": [int(sys.argv[2])]
}))
PYJSON
)"

request "$COOKIE_A" POST "/api/categories/reorder.php" "$PAYLOAD" "$TOKEN_A"
expect 422 "Account A cannot reorder B's category"

PAYLOAD="$(python - "$RESTAURANT_A" "$PRODUCT_B" <<'PYJSON'
import json, sys
print(json.dumps({
    "restaurant_id": int(sys.argv[1]),
    "product_ids": [int(sys.argv[2])]
}))
PYJSON
)"

request "$COOKIE_A" POST "/api/products/reorder.php" "$PAYLOAD" "$TOKEN_A"
expect 422 "Account A cannot reorder B's product"

# --------------------------------------------------
# PRODUCT IMAGE OWNERSHIP
# --------------------------------------------------

IMAGE_STATUS="$(curl -sS --max-time 15 \
    -b "$COOKIE_A" -c "$COOKIE_A" \
    -o "$RESPONSE" -w "%{http_code}" \
    -X POST \
    -H "X-CSRF-Token: $TOKEN_A" \
    -F "product_id=$PRODUCT_B" \
    -F "remove=1" \
    "$BASE/api/products/upload-image.php")"
LAST_STATUS="$IMAGE_STATUS"
expect 404 "Account A cannot remove B's product image"

request "$COOKIE_B" GET "/api/products/item.php?id=$PRODUCT_B"
expect 200 "Account B retains product access"

PRODUCT_NAME="$(json_value data.product.name)"
[[ "$PRODUCT_NAME" == "Private Product B" ]] || {
    echo "[FAIL] B's product changed after unauthorized image request."
    exit 1
}
echo "[PASS] Unauthorized image request did not modify B's product"

# --------------------------------------------------
# RESTAURANT RESOURCE ISOLATION
# --------------------------------------------------

request "$COOKIE_A" GET "/api/restaurants/item.php?id=$RESTAURANT_B"
expect 404 "Account A cannot read B's restaurant"

request "$COOKIE_A" PATCH "/api/restaurants/item.php?id=$RESTAURANT_B" \
    '{"name":"Unauthorized Restaurant Change"}' "$TOKEN_A"
expect 404 "Account A cannot update B's restaurant"

request "$COOKIE_A" DELETE "/api/restaurants/item.php?id=$RESTAURANT_B" \
    "" "$TOKEN_A"
expect 404 "Account A cannot archive B's restaurant"

request "$COOKIE_B" GET "/api/restaurants/item.php?id=$RESTAURANT_B"
expect 200 "Account B retains restaurant access"

RESTAURANT_STATUS="$(json_value data.restaurant.status)"
[[ "$RESTAURANT_STATUS" == "active" ]] || {
    echo "[FAIL] B's restaurant was unexpectedly modified."
    exit 1
}
echo "[PASS] B's restaurant remains active"

# --------------------------------------------------
# CATEGORY AND PRODUCT REORDER ISOLATION
# --------------------------------------------------

PAYLOAD="$(python - "$RESTAURANT_A" "$CATEGORY_B" <<'PYJSON'
import json, sys
print(json.dumps({
    "restaurant_id": int(sys.argv[1]),
    "category_ids": [int(sys.argv[2])]
}))
PYJSON
)"

request "$COOKIE_A" POST "/api/categories/reorder.php" "$PAYLOAD" "$TOKEN_A"
expect 422 "Account A cannot reorder B's category"

PAYLOAD="$(python - "$RESTAURANT_A" "$PRODUCT_B" <<'PYJSON'
import json, sys
print(json.dumps({
    "restaurant_id": int(sys.argv[1]),
    "product_ids": [int(sys.argv[2])]
}))
PYJSON
)"

request "$COOKIE_A" POST "/api/products/reorder.php" "$PAYLOAD" "$TOKEN_A"
expect 422 "Account A cannot reorder B's product"

# --------------------------------------------------
# PRODUCT IMAGE OWNERSHIP
# --------------------------------------------------

IMAGE_STATUS="$(curl -sS --max-time 15 \
    -b "$COOKIE_A" -c "$COOKIE_A" \
    -o "$RESPONSE" -w "%{http_code}" \
    -X POST \
    -H "X-CSRF-Token: $TOKEN_A" \
    -F "product_id=$PRODUCT_B" \
    -F "remove=1" \
    "$BASE/api/products/upload-image.php")"
LAST_STATUS="$IMAGE_STATUS"
expect 404 "Account A cannot remove B's product image"

request "$COOKIE_B" GET "/api/products/item.php?id=$PRODUCT_B"
expect 200 "Account B retains product access"

PRODUCT_NAME="$(json_value data.product.name)"
[[ "$PRODUCT_NAME" == "Private Product B" ]] || {
    echo "[FAIL] B's product changed after unauthorized image request."
    exit 1
}
echo "[PASS] Unauthorized image request did not modify B's product"

# --------------------------------------------------
# RESTAURANT RESOURCE ISOLATION
# --------------------------------------------------

request "$COOKIE_A" GET "/api/restaurants/item.php?id=$RESTAURANT_B"
expect 404 "Account A cannot read B's restaurant"

request "$COOKIE_A" PATCH "/api/restaurants/item.php?id=$RESTAURANT_B" \
    '{"name":"Unauthorized Restaurant Change"}' "$TOKEN_A"
expect 404 "Account A cannot update B's restaurant"

request "$COOKIE_A" DELETE "/api/restaurants/item.php?id=$RESTAURANT_B" \
    "" "$TOKEN_A"
expect 404 "Account A cannot archive B's restaurant"

request "$COOKIE_B" GET "/api/restaurants/item.php?id=$RESTAURANT_B"
expect 200 "Account B retains restaurant access"

RESTAURANT_STATUS="$(json_value data.restaurant.status)"
[[ "$RESTAURANT_STATUS" == "active" ]] || {
    echo "[FAIL] B's restaurant was unexpectedly modified."
    exit 1
}
echo "[PASS] B's restaurant remains active"

# --------------------------------------------------
# CATEGORY AND PRODUCT REORDER ISOLATION
# --------------------------------------------------

PAYLOAD="$(python - "$RESTAURANT_A" "$CATEGORY_B" <<'PYJSON'
import json, sys
print(json.dumps({
    "restaurant_id": int(sys.argv[1]),
    "category_ids": [int(sys.argv[2])]
}))
PYJSON
)"

request "$COOKIE_A" POST "/api/categories/reorder.php" "$PAYLOAD" "$TOKEN_A"
expect 422 "Account A cannot reorder B's category"

PAYLOAD="$(python - "$RESTAURANT_A" "$PRODUCT_B" <<'PYJSON'
import json, sys
print(json.dumps({
    "restaurant_id": int(sys.argv[1]),
    "product_ids": [int(sys.argv[2])]
}))
PYJSON
)"

request "$COOKIE_A" POST "/api/products/reorder.php" "$PAYLOAD" "$TOKEN_A"
expect 422 "Account A cannot reorder B's product"

# --------------------------------------------------
# PRODUCT IMAGE OWNERSHIP
# --------------------------------------------------

IMAGE_STATUS="$(curl -sS --max-time 15 \
    -b "$COOKIE_A" -c "$COOKIE_A" \
    -o "$RESPONSE" -w "%{http_code}" \
    -X POST \
    -H "X-CSRF-Token: $TOKEN_A" \
    -F "product_id=$PRODUCT_B" \
    -F "remove=1" \
    "$BASE/api/products/upload-image.php")"
LAST_STATUS="$IMAGE_STATUS"
expect 404 "Account A cannot remove B's product image"

request "$COOKIE_B" GET "/api/products/item.php?id=$PRODUCT_B"
expect 200 "Account B retains product access"

PRODUCT_NAME="$(json_value data.product.name)"
[[ "$PRODUCT_NAME" == "Private Product B" ]] || {
    echo "[FAIL] B's product changed after unauthorized image request."
    exit 1
}
echo "[PASS] Unauthorized image request did not modify B's product"

# --------------------------------------------------
# RESTAURANT RESOURCE ISOLATION
# --------------------------------------------------

request "$COOKIE_A" GET "/api/restaurants/item.php?id=$RESTAURANT_B"
expect 404 "Account A cannot read B's restaurant"

request "$COOKIE_A" PATCH "/api/restaurants/item.php?id=$RESTAURANT_B" \
    '{"name":"Unauthorized Restaurant Change"}' "$TOKEN_A"
expect 404 "Account A cannot update B's restaurant"

request "$COOKIE_A" DELETE "/api/restaurants/item.php?id=$RESTAURANT_B" \
    "" "$TOKEN_A"
expect 404 "Account A cannot archive B's restaurant"

request "$COOKIE_B" GET "/api/restaurants/item.php?id=$RESTAURANT_B"
expect 200 "Account B retains restaurant access"

RESTAURANT_STATUS="$(json_value data.restaurant.status)"
[[ "$RESTAURANT_STATUS" == "active" ]] || {
    echo "[FAIL] B's restaurant was unexpectedly modified."
    exit 1
}
echo "[PASS] B's restaurant remains active"

# --------------------------------------------------
# CATEGORY AND PRODUCT REORDER ISOLATION
# --------------------------------------------------

PAYLOAD="$(python - "$RESTAURANT_A" "$CATEGORY_B" <<'PYJSON'
import json, sys
print(json.dumps({
    "restaurant_id": int(sys.argv[1]),
    "category_ids": [int(sys.argv[2])]
}))
PYJSON
)"

request "$COOKIE_A" POST "/api/categories/reorder.php" "$PAYLOAD" "$TOKEN_A"
expect 422 "Account A cannot reorder B's category"

PAYLOAD="$(python - "$RESTAURANT_A" "$PRODUCT_B" <<'PYJSON'
import json, sys
print(json.dumps({
    "restaurant_id": int(sys.argv[1]),
    "product_ids": [int(sys.argv[2])]
}))
PYJSON
)"

request "$COOKIE_A" POST "/api/products/reorder.php" "$PAYLOAD" "$TOKEN_A"
expect 422 "Account A cannot reorder B's product"

# --------------------------------------------------
# PRODUCT IMAGE OWNERSHIP
# --------------------------------------------------

IMAGE_STATUS="$(curl -sS --max-time 15 \
    -b "$COOKIE_A" -c "$COOKIE_A" \
    -o "$RESPONSE" -w "%{http_code}" \
    -X POST \
    -H "X-CSRF-Token: $TOKEN_A" \
    -F "product_id=$PRODUCT_B" \
    -F "remove=1" \
    "$BASE/api/products/upload-image.php")"
LAST_STATUS="$IMAGE_STATUS"
expect 404 "Account A cannot remove B's product image"

request "$COOKIE_B" GET "/api/products/item.php?id=$PRODUCT_B"
expect 200 "Account B retains product access"

PRODUCT_NAME="$(json_value data.product.name)"
[[ "$PRODUCT_NAME" == "Private Product B" ]] || {
    echo "[FAIL] B's product changed after unauthorized image request."
    exit 1
}
echo "[PASS] Unauthorized image request did not modify B's product"

# --------------------------------------------------
# PLATFORM ADMIN API DENIAL
# --------------------------------------------------

for endpoint in \
    "/api/platform/dashboard.php" \
    "/api/platform/restaurants.php" \
    "/api/platform/plans.php" \
    "/api/platform/settings.php" \
    "/api/platform/activity.php"
do
    request "$COOKIE_A" GET "$endpoint"
    expect 403 "Restaurant account denied: $endpoint"
done

echo
echo "=========================================="
echo " ACCESS CONTROL TEST SUMMARY"
echo " ALL TESTS PASSED"
echo "=========================================="
