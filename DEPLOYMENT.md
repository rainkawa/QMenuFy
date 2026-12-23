# QMenuFy Production Deployment

## 1. Hosting requirements

- Apache with `.htaccess` support.
- PHP 8.1 or newer.
- PHP extensions: PDO, PDO MySQL and OpenSSL.
- MariaDB or MySQL with InnoDB support.
- HTTPS enabled for the domain.
- Writable `uploads/product-images/` directory.

The hosting provider must allow the Apache directives used by the root
`.htaccess`: FileInfo, Indexes, and optionally Headers, Expires and Deflate.
The optional caching and compression sections are skipped when their
Apache modules are unavailable.

## 2. Document root

The project root is the web document root. It contains `index.html`,
`menu.html`, `api/`, `assets/`, `admin/` and `platform/`.

Do not expose the repository through a separate public Git directory.
The root `.htaccess` blocks access to backend files and common private files.

If the hosting provider supports a document root outside the project,
prefer placing private configuration and runtime storage outside the
public document root.

## 3. Database configuration

Create a dedicated production database and database user.

Configure these environment variables in the hosting control panel:

- APP_ENV=production
- APP_DEBUG=false
- APP_URL=https://your-domain.example
- QMENUFY_DB_HOST
- QMENUFY_DB_PORT
- QMENUFY_DB_NAME
- QMENUFY_DB_USER
- QMENUFY_DB_PASSWORD
- QMENUFY_DB_CHARSET=utf8mb4

Use the actual database host and credentials provided by the hosting company.
Do not reuse development credentials.

Alternatively, create `backend/config/config.php` from
`backend/config/config.example.php` and set restrictive file permissions.
Never commit that private file.

The application does not automatically load `.env` files.

## 4. Database migrations

Take a database backup before applying migrations.

Run the migration runner from the hosting terminal:

    php backend/bin/migrate.php

The runner applies pending migration files in filename order and records
completed migrations in `schema_migrations`.

Do not manually recreate tables or delete the production database.

## 5. File permissions

The PHP process must be able to write to:

    uploads/product-images/

Use the least permissive permissions supported by the hosting provider.
Do not make the whole project directory world-writable.

Keep database configuration, logs and backups private.

## 6. HTTPS and domain

- Point the domain to the project document root.
- Enable the hosting provider's SSL certificate.
- Set APP_URL to the final HTTPS domain.
- Verify that login, sessions and API requests use HTTPS.
- Configure the canonical domain and HTTP-to-HTTPS redirect in the hosting
  control panel when available.

This project does not assume a particular www/non-www canonical domain.

## 7. Deployment checks

Run these commands from the project root:

    php backend/bin/environment-check.php
    php backend/bin/audit.php
    bash backend/bin/test-deployment-infrastructure.sh

Check the public health endpoint after deployment:

    https://your-domain.example/api/health.php

A healthy production response should report:
- status: operational
- database: connected

Do not expose CLI scripts as public web endpoints.

## 8. Backups and operations

Use the existing CLI backup and verification scripts.
Keep backup archives outside the public document root whenever possible.
Test restoration on a separate database before relying on a backup.

Do not run database restore commands as part of a routine code deployment.
