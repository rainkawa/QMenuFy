<?php

declare(strict_types=1);

namespace QMenuFy;

use PDO;
use RuntimeException;
use Throwable;

final class DatabaseBackup
{
    private const FORMAT = 'qmenufy-database-backup-v1';

    private static function identifier(string $name): string
    {
        if (!preg_match('/^[A-Za-z0-9_]+$/', $name)) {
            throw new RuntimeException('Invalid database identifier.');
        }

        return '`' . $name . '`';
    }

    private static function tables(PDO $db): array
    {
        $rows = $db->query(
            "SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'"
        )->fetchAll(PDO::FETCH_NUM);

        $tables = array_map(
            static fn(array $row): string => (string) $row[0],
            $rows
        );

        sort($tables, SORT_STRING);

        if ($tables === []) {
            throw new RuntimeException('No database tables were found.');
        }

        return $tables;
    }

    private static function columns(PDO $db, string $table): array
    {
        $statement = $db->query(
            'SHOW COLUMNS FROM ' . self::identifier($table)
        );

        return array_map(
            static fn(array $row): string => (string) $row['Field'],
            $statement->fetchAll(PDO::FETCH_ASSOC)
        );
    }

    private static function writeRecord($handle, array $record): void
    {
        $json = json_encode(
            $record,
            JSON_THROW_ON_ERROR
                | JSON_INVALID_UTF8_SUBSTITUTE
                | JSON_UNESCAPED_SLASHES
        );

        if (gzwrite($handle, $json . "\n") === false) {
            throw new RuntimeException('Could not write backup data.');
        }
    }

    private static function readRecord($handle): ?array
    {
        $line = gzgets($handle);

        if ($line === false) {
            return null;
        }

        $record = json_decode(
            $line,
            true,
            512,
            JSON_THROW_ON_ERROR
        );

        if (!is_array($record)) {
            throw new RuntimeException('Invalid backup record.');
        }

        return $record;
    }

    public static function create(PDO $db): string
    {
        if (!extension_loaded('zlib')) {
            throw new RuntimeException('PHP zlib extension is required.');
        }

        $directory = dirname(__DIR__) . '/storage/backups';

        if (
            !is_dir($directory)
            && !mkdir($directory, 0700, true)
            && !is_dir($directory)
        ) {
            throw new RuntimeException('Could not create backup directory.');
        }

        @chmod($directory, 0700);

        $filename = 'qmenufy-' . gmdate('Ymd-His')
            . '-' . bin2hex(random_bytes(4)) . '.jsonl.gz';

        $path = $directory . '/' . $filename;
        $handle = gzopen($path, 'wb9');

        if ($handle === false) {
            throw new RuntimeException('Could not create backup file.');
        }

        try {
            $tables = self::tables($db);

            self::writeRecord($handle, [
                'type' => 'manifest',
                'format' => self::FORMAT,
                'created_at' => gmdate('c'),
                'tables' => $tables,
            ]);

            foreach ($tables as $table) {
                $columns = self::columns($db, $table);

                self::writeRecord($handle, [
                    'type' => 'table_start',
                    'table' => $table,
                    'columns' => $columns,
                ]);

                $query = $db->query(
                    'SELECT * FROM ' . self::identifier($table)
                );

                $count = 0;

                while ($row = $query->fetch(PDO::FETCH_ASSOC)) {
                    self::writeRecord($handle, [
                        'type' => 'row',
                        'table' => $table,
                        'data' => $row,
                    ]);

                    $count++;
                }

                self::writeRecord($handle, [
                    'type' => 'table_end',
                    'table' => $table,
                    'rows' => $count,
                ]);
            }

            self::writeRecord($handle, [
                'type' => 'complete',
                'table_count' => count($tables),
            ]);

            if (!gzclose($handle)) {
                throw new RuntimeException('Could not finalize backup file.');
            }

            $handle = null;
            @chmod($path, 0600);

            if (!is_file($path) || filesize($path) === 0) {
                throw new RuntimeException('Backup file is empty.');
            }

            return $path;
        } catch (Throwable $exception) {
            if (is_resource($handle)) {
                gzclose($handle);
            }

            if (is_file($path)) {
                unlink($path);
            }

            throw $exception;
        }
    }

    private static function scan(
        string $path,
        PDO $db,
        ?callable $onRow = null
    ): array {
        $handle = gzopen($path, 'rb');

        if ($handle === false) {
            throw new RuntimeException('Could not open backup file.');
        }

        try {
            $manifest = self::readRecord($handle);

            if (
                ($manifest['type'] ?? null) !== 'manifest'
                || ($manifest['format'] ?? null) !== self::FORMAT
                || !isset($manifest['tables'])
                || !is_array($manifest['tables'])
            ) {
                throw new RuntimeException('Unsupported backup format.');
            }

            $backupTables = $manifest['tables'];
            $liveTables = self::tables($db);

            if (
                $backupTables !== $liveTables
                || count(array_unique($backupTables)) !== count($backupTables)
            ) {
                throw new RuntimeException(
                    'Backup tables do not match the current database schema.'
                );
            }

            $counts = [];

            foreach ($backupTables as $table) {
                if (!is_string($table)) {
                    throw new RuntimeException('Invalid table name in backup.');
                }

                $start = self::readRecord($handle);
                $liveColumns = self::columns($db, $table);

                if (
                    ($start['type'] ?? null) !== 'table_start'
                    || ($start['table'] ?? null) !== $table
                    || ($start['columns'] ?? null) !== $liveColumns
                ) {
                    throw new RuntimeException(
                        'Table structure mismatch: ' . $table
                    );
                }

                $count = 0;

                while (true) {
                    $record = self::readRecord($handle);

                    if ($record === null) {
                        throw new RuntimeException(
                            'Backup ended before table completion.'
                        );
                    }

                    if (
                        ($record['type'] ?? null) === 'table_end'
                        && ($record['table'] ?? null) === $table
                    ) {
                        if ((int) ($record['rows'] ?? -1) !== $count) {
                            throw new RuntimeException(
                                'Row count mismatch: ' . $table
                            );
                        }

                        break;
                    }

                    if (
                        ($record['type'] ?? null) !== 'row'
                        || ($record['table'] ?? null) !== $table
                        || !isset($record['data'])
                        || !is_array($record['data'])
                        || array_keys($record['data']) !== $liveColumns
                    ) {
                        throw new RuntimeException(
                            'Invalid row data in table: ' . $table
                        );
                    }

                    if ($onRow !== null) {
                        $onRow($table, $record['data']);
                    }

                    $count++;
                }

                $counts[$table] = $count;
            }

            $footer = self::readRecord($handle);

            if (
                ($footer['type'] ?? null) !== 'complete'
                || (int) ($footer['table_count'] ?? -1) !== count($backupTables)
                || self::readRecord($handle) !== null
            ) {
                throw new RuntimeException(
                    'Backup completion record is invalid.'
                );
            }

            return [
                'tables' => $backupTables,
                'counts' => $counts,
                'created_at' => $manifest['created_at'] ?? null,
            ];
        } finally {
            gzclose($handle);
        }
    }

    private static function resolveBackup(string $file): string
    {
        $base = realpath(dirname(__DIR__) . '/storage/backups');
        $path = realpath($file);

        if ($base === false || $path === false || !is_file($path)) {
            throw new RuntimeException('Backup file was not found.');
        }

        if (!str_starts_with($path, $base . DIRECTORY_SEPARATOR)) {
            throw new RuntimeException(
                'Backup file must be inside backend/storage/backups/.'
            );
        }

        return $path;
    }

    public static function verify(PDO $db, string $file): array
    {
        return self::scan(self::resolveBackup($file), $db);
    }

    public static function restore(PDO $db, string $file): array
    {
        $path = self::resolveBackup($file);

        // Validate the complete archive before changing any database rows.
        $info = self::scan($path, $db);

        $db->exec('SET FOREIGN_KEY_CHECKS = 0');

        try {
            $db->beginTransaction();

            foreach (array_reverse($info['tables']) as $table) {
                $db->exec(
                    'DELETE FROM ' . self::identifier($table)
                );
            }

            $currentTable = null;
            $insert = null;

            self::scan(
                $path,
                $db,
                static function (string $table, array $row) use (
                    $db,
                    &$currentTable,
                    &$insert
                ): void {
                    if ($currentTable !== $table) {
                        $currentTable = $table;
                        $columns = array_keys($row);

                        $quotedColumns = array_map(
                            [self::class, 'identifier'],
                            $columns
                        );

                        $placeholders = implode(
                            ', ',
                            array_fill(0, count($columns), '?')
                        );

                        $insert = $db->prepare(
                            'INSERT INTO ' . self::identifier($table)
                            . ' (' . implode(', ', $quotedColumns) . ')'
                            . ' VALUES (' . $placeholders . ')'
                        );
                    }

                    $insert->execute(array_values($row));
                }
            );

            $db->commit();

            return $info;
        } catch (Throwable $exception) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }

            throw $exception;
        } finally {
            $db->exec('SET FOREIGN_KEY_CHECKS = 1');
        }
    }
}
