#!/data/data/com.termux/files/usr/bin/bash

set -Eeuo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

for cmd in php curl python mariadb base64; do
    command -v "$cmd" >/dev/null 2>&1 || {
        echo "[FAIL] Missing command: $cmd"
        exit 1
    }
done

mkdir -p backend/storage

PORT=18084
BASE="http://127.0.0.1:$PORT"

COOKIE="$ROOT/backend/storage/.menu-test-cookie"
RESPONSE="$ROOT/backend/storage/.menu-test-response.json"
LOG="$ROOT/backend/storage/.menu-test-server.log"
PNG="$ROOT/backend/storage/.menu-test-image.png"

STAMP="$(date +%s)-$$"
EMAIL="menu-test-$STAMP@example.com"
PASSWORD="QMenuFy-Menu-Test-2026!"

SERVER_PID=""
LAST_STATUS=""
UPLOADED_IMAGE=""

cleanup() {
    if [[ -n "$SERVER_PID" ]]; then
        kill "$SERVER_PID" 2>/dev/null || true
        wait "$SERVER_PID" 2>/dev/null || true
    fi

    if [[ -n "$UPLOADED_IMAGE" ]]; then
        rm -f "$ROOT$UPLOADED_IMAGE"
    fi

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

    rm -f "$COOKIE" "$RESPONSE" "$LOG" "$PNG"
}

trap cleanup EXIT

: > "$COOKIE"

echo "========================================"
echo " QMenuFy v0.8.4 MENU INTEGRATION TEST"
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

multipart_request() {
    local path="$1"
    shift

    LAST_STATUS="$(curl -sS --max-time 20 \
        -b "$COOKIE" -c "$COOKIE" \
        -H "X-CSRF-Token: $TOKEN" \
        -H "Accept: application/json" \
        -o "$RESPONSE" -w "%{http_code}" \
        "$@" "$BASE$path")"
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

# --------------------------------------------------
# AUTHENTICATION
# --------------------------------------------------

request GET "/api/auth/csrf.php"
expect 200 "CSRF endpoint"
TOKEN="$(json_value "data.csrf_token")"

request POST "/api/auth/register.php" \
    "{\"name\":\"Menu Integration Test\",\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" \
    "$TOKEN"
expect 201 "Create temporary test account"

request POST "/api/auth/login.php" \
    "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" \
    "$TOKEN"
expect 200 "Login test account"
TOKEN="$(json_value "data.csrf_token")"

# --------------------------------------------------
# RESTAURANT
# --------------------------------------------------

request POST "/api/restaurants/" \
    '{"name":"Menu Integration Test Restaurant"}' "$TOKEN"
expect 201 "Create test restaurant"

RESTAURANT_ID="$(json_value "data.restaurant.id")"

# --------------------------------------------------
# CATEGORIES
# --------------------------------------------------

request POST "/api/categories/" \
    "{\"restaurant_id\":$RESTAURANT_ID,\"name\":\"First Category\"}" "$TOKEN"
expect 201 "Create first category"
CATEGORY_1="$(json_value "data.category.id")"

request POST "/api/categories/" \
    "{\"restaurant_id\":$RESTAURANT_ID,\"name\":\"Second Category\"}" "$TOKEN"
expect 201 "Create second category"
CATEGORY_2="$(json_value "data.category.id")"

request POST "/api/categories/reorder.php" \
    "{\"restaurant_id\":$RESTAURANT_ID,\"category_ids\":[$CATEGORY_2,$CATEGORY_1]}" \
    "$TOKEN"
expect 200 "Reorder categories"

request GET "/api/categories/?restaurant_id=$RESTAURANT_ID"
expect 200 "Read reordered categories"

ORDER_FIRST="$(json_value "data.categories.0.id")"
[[ "$ORDER_FIRST" == "$CATEGORY_2" ]] || {
    echo "[FAIL] Category order was not persisted."
    exit 1
}
echo "[PASS] Category order persisted"

request PATCH "/api/categories/item.php?id=$CATEGORY_2" \
    '{"is_active":false}' "$TOKEN"
expect 200 "Hide category"

request GET "/api/categories/item.php?id=$CATEGORY_2"
expect 200 "Read category visibility"

ACTIVE="$(json_value "data.category.is_active")"
[[ "$ACTIVE" == "False" || "$ACTIVE" == "false" ]] || {
    echo "[FAIL] Category visibility was not updated."
    exit 1
}
echo "[PASS] Category visibility persisted"

# --------------------------------------------------
# PRODUCTS
# --------------------------------------------------

request POST "/api/products/" \
    "{\"restaurant_id\":$RESTAURANT_ID,\"category_id\":$CATEGORY_1,\"name\":\"Test Pizza One\",\"price\":\"12.50\",\"translations\":{\"sq\":\"Pershkrimi\",\"en\":\"Description\"}}" \
    "$TOKEN"
expect 201 "Create first product"
PRODUCT_1="$(json_value "data.product.id")"

request POST "/api/products/" \
    "{\"restaurant_id\":$RESTAURANT_ID,\"category_id\":$CATEGORY_1,\"name\":\"Test Pizza Two\",\"price\":\"14.00\"}" \
    "$TOKEN"
expect 201 "Create second product"
PRODUCT_2="$(json_value "data.product.id")"

request POST "/api/products/reorder.php" \
    "{\"restaurant_id\":$RESTAURANT_ID,\"product_ids\":[$PRODUCT_2,$PRODUCT_1]}" \
    "$TOKEN"
expect 200 "Reorder products"

request GET "/api/products/?restaurant_id=$RESTAURANT_ID"
expect 200 "Read reordered products"

ORDER_FIRST="$(json_value "data.products.0.id")"
[[ "$ORDER_FIRST" == "$PRODUCT_2" ]] || {
    echo "[FAIL] Product order was not persisted."
    exit 1
}
echo "[PASS] Product order persisted"

# --------------------------------------------------
# TRANSLATIONS
# --------------------------------------------------

request PATCH "/api/products/item.php?id=$PRODUCT_1" \
    '{"translations":{"sq":"Shqip","en":"English","tr":"Turkce","de":"Deutsch"}}' \
    "$TOKEN"
expect 200 "Save four-language descriptions"

request GET "/api/products/item.php?id=$PRODUCT_1"
expect 200 "Read product translations"

LANG_COUNT="$(python - "$RESPONSE" <<'PY'
import json, sys
data=json.load(open(sys.argv[1], encoding="utf-8"))
print(len(data["data"]["product"]["translations"]))
PY
)"

[[ "$LANG_COUNT" == "4" ]] || {
    echo "[FAIL] Expected four translations, got $LANG_COUNT."
    exit 1
}
echo "[PASS] Four translations persisted"

request PATCH "/api/products/item.php?id=$PRODUCT_1" \
    '{"translations":{"en":"Updated English","de":"Aktualisiert"}}' \
    "$TOKEN"
expect 200 "Replace translation set"

request GET "/api/products/item.php?id=$PRODUCT_1"
expect 200 "Read replaced translations"

LANG_COUNT="$(python - "$RESPONSE" <<'PY'
import json, sys
data=json.load(open(sys.argv[1], encoding="utf-8"))
translations=data["data"]["product"]["translations"]
assert set(translations) == {"en", "de"}
assert translations["en"] == "Updated English"
print(len(translations))
PY
)"

[[ "$LANG_COUNT" == "2" ]] || {
    echo "[FAIL] Old translations were not removed."
    exit 1
}
echo "[PASS] Removed translations no longer remain in database"

request PATCH "/api/products/item.php?id=$PRODUCT_1" \
    '{"translations":{}}' "$TOKEN"
expect 200 "Clear all translations"

request GET "/api/products/item.php?id=$PRODUCT_1"
expect 200 "Verify empty translations"

LANG_COUNT="$(python - "$RESPONSE" <<'PY'
import json, sys
data=json.load(open(sys.argv[1], encoding="utf-8"))
print(len(data["data"]["product"]["translations"]))
PY
)"

[[ "$LANG_COUNT" == "0" ]] || {
    echo "[FAIL] Translation clearing failed."
    exit 1
}
echo "[PASS] Empty translation set persisted"

# --------------------------------------------------
# IMAGE UPLOAD
# --------------------------------------------------

echo "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aZkAAAAASUVORK5CYII=" \
    | base64 -d > "$PNG"

multipart_request "/api/products/upload-image.php" \
    -F "product_id=$PRODUCT_1" \
    -F "image=@$PNG;type=image/png"
expect 200 "Upload valid PNG product image"

UPLOADED_IMAGE="$(json_value "data.image_url")"

[[ "$UPLOADED_IMAGE" == /uploads/product-images/*.png ]] || {
    echo "[FAIL] Uploaded image path is invalid."
    exit 1
}
echo "[PASS] Image stored using managed upload path"

request GET "/api/products/item.php?id=$PRODUCT_1"
expect 200 "Read uploaded product image"

IMAGE_URL="$(json_value "data.product.image_url")"
[[ "$IMAGE_URL" == "$UPLOADED_IMAGE" ]] || {
    echo "[FAIL] Product image URL was not saved."
    exit 1
}
echo "[PASS] Product image URL persisted"

multipart_request "/api/products/upload-image.php" \
    -F "product_id=$PRODUCT_1" \
    -F "remove=1"
expect 200 "Remove product image"

request GET "/api/products/item.php?id=$PRODUCT_1"
expect 200 "Verify image removal"

IMAGE_URL="$(json_value "data.product.image_url")"
[[ "$IMAGE_URL" == "None" || "$IMAGE_URL" == "null" || -z "$IMAGE_URL" ]] || {
    echo "[FAIL] Product image was not removed."
    exit 1
}
echo "[PASS] Product image removed from database"

# --------------------------------------------------
# CATEGORY DELETE PROTECTION
# --------------------------------------------------

request DELETE "/api/categories/item.php?id=$CATEGORY_1" "" "$TOKEN"
expect 409 "Prevent deleting category containing products"

# --------------------------------------------------
# CLEAN TEST DATA
# --------------------------------------------------

request DELETE "/api/products/item.php?id=$PRODUCT_1" "" "$TOKEN"
expect 200 "Delete first test product"

request DELETE "/api/products/item.php?id=$PRODUCT_2" "" "$TOKEN"
expect 200 "Delete second test product"

request DELETE "/api/categories/item.php?id=$CATEGORY_1" "" "$TOKEN"
expect 200 "Delete empty first category"

request DELETE "/api/categories/item.php?id=$CATEGORY_2" "" "$TOKEN"
expect 200 "Delete empty second category"

echo
echo "========================================"
echo " MENU INTEGRATION TEST SUMMARY"
echo " ALL TESTS PASSED"
echo "========================================"
