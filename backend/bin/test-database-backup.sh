#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

cd "$(dirname "$0")/../.."

echo "======================================"
echo " QMenuFy v0.9.2 DATABASE BACKUP TEST"
echo "======================================"

for file in \
    backend/src/DatabaseBackup.php \
    backend/bin/backup.php \
    backend/bin/verify-backup.php \
    backend/bin/restore.php \
    backend/bin/database-check.php
do
    php -l "$file"
done

echo
echo "[TEST] Database integrity check"
php backend/bin/database-check.php

echo
echo "[TEST] Creating database backup"
BACKUP_OUTPUT="$(php backend/bin/backup.php)"
printf '%s\n' "$BACKUP_OUTPUT"

BACKUP_FILE="$(printf '%s\n' "$BACKUP_OUTPUT" | sed -n 's/^Backup created: //p')"

if [ -z "$BACKUP_FILE" ] || [ ! -s "$BACKUP_FILE" ]; then
    echo "[FAIL] Backup file was not created."
    exit 1
fi

echo
echo "[TEST] Verifying generated backup"
php backend/bin/verify-backup.php "$BACKUP_FILE"

echo
echo "[TEST] Restore confirmation protection"

if php backend/bin/restore.php "$BACKUP_FILE" >/dev/null 2>&1; then
    echo "[FAIL] Restore ran without explicit confirmation."
    exit 1
else
    echo "[PASS] Restore requires --confirm-restore."
fi

echo
echo "ALL DATABASE BACKUP TESTS PASSED"
echo "Backup retained at: $BACKUP_FILE"
