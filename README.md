# QMenuFy

### v1.0.0 — Stable Release

- Disabled public customer registration.
- Added platform-admin-only customer and restaurant onboarding.
- Customer account and restaurant are created in one database transaction.
- Added optional package assignment during onboarding.
- Added centralized activity logging for new customer creation.
- Confirmed that QMenuFy does not provide online ordering or online payments.
- Customer sales are handled in person; QR materials are delivered physically.

Smart Digital Menu Platform.

**Tagline:** Your Menu. One Scan.

## Current Version

### v1.0.3.1 — Tenant Isolation Test Safety Patch
- Replaced unsafe global orphan-restaurant deletion in access tests.
- Test cleanup now targets only restaurants belonging to generated test accounts.
- Removed duplicated tenant-isolation test blocks.
- Added public-menu cross-tenant category and product isolation checks.
- Corrected release-candidate version metadata and assertions.
- No production API changes or database migrations.

### v1.0.3 — Tenant Isolation Coverage & Test Safety
- Expanded automated tenant-isolation coverage for restaurant resources.
- Added cross-tenant category and product reorder authorization tests.
- Added cross-tenant product image removal authorization tests.
- Added restaurant read, update and archive isolation tests.
- Replaced unsafe global orphan-restaurant cleanup with scoped test cleanup.
- Extended release-candidate version checks.
- No database migration required.


### v1.0.2 — Access Control & Tenant Isolation
- Added automated cross-restaurant category and product access tests.
- Verified that restaurant accounts cannot read or modify another restaurant's data.
- Verified that ordinary restaurant accounts cannot access platform administration APIs.
- Verified that legitimate access to a restaurant's own data remains functional.
- Added access-control tests to the end-to-end and release-candidate suites.
- No database migration required.


### v1.0.1 — Security Finalization
- Added production-mode registration lock verification, including attempts to override the test registration flag.
- Added automated checks for unauthenticated platform API access.
- Added HTTP security header and session cookie verification.
- Added Git hygiene checks for runtime storage artifacts.
- Excluded all runtime storage files from Git.
- Added security finalization checks to the end-to-end release suite.
- No database migration required.

- Added a unified release-candidate validation command.
- Added release metadata consistency checks across bootstrap, audit, README and health tests.
- Added PHP syntax validation across backend and API files.
- Added Bash syntax validation across backend test scripts.
- Added optional JavaScript syntax validation when Node.js is available.
- Added checks for private database configuration exclusion from Git.
- Added production deployment infrastructure validation.
- Runs the complete end-to-end integration test suite.
- No database migration required.

### v0.9.8 — End-to-End Testing
- Added a unified end-to-end test runner for the complete application workflow.
- Added live MariaDB connectivity verification before integration tests.
- Added HTTP health endpoint checks for application version and database status.
- Combined authentication, restaurant profile, menu and account security integration tests.
- Added complete PHP syntax validation before the release audit.
- Extended the release audit to require the end-to-end test runner.
- No database migration required.

### v0.9.7 — Deployment Infrastructure
- Hardened Apache routing and blocked direct web access to backend files.
- Added static asset caching for CSS, JavaScript, images and fonts.
- Added optional text response compression when Apache modules are available.
- Added production deployment documentation for hosting, database and HTTPS.
- Added automated deployment infrastructure checks.
- Corrected stale release version messages in the backend audit.
- No database migration required.

### v0.9.6 — Performance & Compatibility
- Cached normalized product search text to reduce repeated filtering work.
- Debounced menu search rendering.
- Added explicit product image dimensions to reduce layout shifts.
- Added low-priority lazy image loading hints.
- Added public menu timeout fallback for browsers without AbortController.
- Added reduced-motion support.
- No database migration required.

### v0.9.3 — Restaurant Experience
- Added a live restaurant setup checklist to the restaurant dashboard.
- Added setup progress based on restaurant profile, contact, categories, menu items and product images.
- Added direct navigation from incomplete checklist items to the relevant panel section.
- Refreshes setup progress automatically after restaurant data changes.
- No database migration required.

### v0.9.2 — Database & Backup
- Added compressed database backup creation using PHP PDO.
- Added backup archive verification against the current database schema.
- Added explicit-confirmation database restore with transaction rollback on failure.
- Added database migration-state and relational integrity checks.
- Excluded runtime database backup files from Git.
- Added automated database backup and verification tests.

### v0.9.1 — Security Hardening

- Added 30-minute idle session expiration.
- Added 12-hour absolute session expiration.
- Regenerated session identifiers after authentication and logout.
- Strengthened session cookie configuration.
- Added additional cross-origin security headers.
- Added automated security hardening integration tests.
- No database migration required.

### v0.9.0 — Production Foundation

## Version History

### v0.9.0 — Production Foundation
- Added centralized application environment management.
- Added development, test and production environment modes.
- Disabled debug output in production mode.
- Added application URL validation.
- Added a production environment configuration template.
- Added a CLI environment readiness check.
- Extended the release audit for production foundation files.
- No database migration required.

### v0.8.9 — Account Profile & Security
- Added authenticated account profile updates.
- Required current-password verification before profile changes.
- Added secure password changes with current-password verification.
- Rotated the authenticated session ID and CSRF token after password changes.
- Added account settings to the restaurant admin panel.
- Added integration tests for profile and password management.
- No database migration required.


### v0.8.8 — Restaurant Onboarding
- Added restaurant account registration to the live restaurant panel.
- Connected registration to the existing authenticated backend API.
- Added automatic sign-in after successful account creation.
- Added first-restaurant creation during onboarding.
- Aligned visible and backend release version metadata.
- No database migration required.

### v0.8.7 — Platform Admin Operations
- Added restaurant plan assignment and plan management controls.
- Added plan price editing and activation controls.
- No database migration required.


### v0.8.6 — Platform Admin Integration
- Added authenticated platform administrator login and logout.
- Added platform administrator access verification.
- Connected dashboard statistics to the platform API.
- Connected restaurant listing and status management to the database.
- Connected plans, platform settings and activity history to their APIs.
- Removed local demo data from the active platform management views.
- No database migration required.


### v0.8.5 — Restaurant Profile & QR Integration
- Connected restaurant profile fields to the restaurant API.
- Added contact email editing and validation.
- Connected the public restaurant URL to the QR code preview.
- Added QR code copy, PNG download and print actions.
- Fixed client-side email validation.
- Prevented duplicate QR print triggers.
- Updated dashboard messaging to reflect backend-connected restaurant data.
- Added restaurant profile API integration tests.
- No database migration required.


### v0.8.4 — Category & Product Admin Integration
- Connected category visibility controls to the database API.
- Added category ordering controls using the existing reorder endpoint.
- Added product ordering controls using the existing reorder endpoint.
- Connected product image uploads and removal to the secure upload API.
- Fixed local managed-image URL rendering in the admin panel.
- Added selected-image preview and client-side file type and size checks.
- Changed product translation updates to replace the complete translation set, allowing removed translations to be cleared.
- Added integration tests for category/product ordering, translation replacement and image uploads.
- No database migration required.

### v0.8.3 — Restaurant Admin Integration
- Added restaurant creation directly from the restaurant admin panel.
- Added restaurant switching for accounts managing multiple restaurants.
- Added restaurant archiving from the admin panel.
- Preserved restaurant data when archiving.
- Added integration tests for multiple restaurants and unique slugs.
- Added cross-user isolation tests for restaurants, categories and products.
- Added role-permission tests for staff memberships.
- Updated backend release metadata and audit version to v0.8.3.
- No database migration required.


### v0.8.3 — Restaurant Admin Integration
- Added restaurant creation directly from the restaurant admin panel.
- Added restaurant switching for accounts managing multiple restaurants.
- Added restaurant archiving from the admin panel.
- Preserved restaurant data when archiving.
- Added integration tests for multiple restaurants and unique slugs.
- Added cross-user isolation tests for restaurants, categories and products.
- Added role-permission tests for staff memberships.
- Updated backend release metadata and audit version to v0.8.3.
- No database migration required.

### v0.8.2 — Authentication Integration
- Added automated authentication integration tests against MariaDB.
- Verified registration, duplicate registration and login.
- Verified session persistence and logout invalidation.
- Verified CSRF rejection and session preservation.
- Verified inactive account login rejection.
- Verified unauthorized API access is blocked.

### v0.8.1 — Database Integration
- Installed and configured a local MariaDB development database.
- Verified the PHP PDO MySQL connection.
- Applied the initial database migrations.
- Verified database tables, indexes and foreign-key relationships.
- Verified migration repeatability.


### v0.8.0 — Integration Foundation
- Standardized the restaurant admin API base URL.
- Standardized the public menu API endpoint URL.
- Added a root base URL to support clean restaurant routes with trailing slashes.
- Updated backend release metadata to v0.8.0.
- Updated the release audit version check.
- No database migration required.

### v0.7.9 — Platform Admin Backend
- Added database-backed platform administrator authorization.
- Added a CLI command to promote an existing account to platform administrator.
- Added central platform dashboard statistics.
- Added platform-wide restaurant listing and owner information.
- Added restaurant status management from the platform API.
- Added restaurant package assignment and assignment history.
- Added plan listing and price/availability management.
- Added persistent platform settings.
- Added centralized platform activity logging.
- Added administrator-only access checks to platform endpoints.
- Added CSRF protection to all platform write operations.
- Added migration for platform administrators, settings and activity logs.

### v0.7.8 — Image & Media Management
- Added authenticated product image upload endpoint.
- Added JPEG, PNG and WebP MIME validation.
- Added a strict 5 MB upload size limit.
- Added server-generated random image filenames.
- Added image content validation using fileinfo and getimagesize.
- Added restaurant membership and owner/admin permission checks.
- Added automatic replacement and removal of managed product images.
- Added safe cleanup of previously managed image files.
- Added upload directory protection against script execution.
- Extended product image URL validation to support managed upload paths.
- Preserved support for external HTTP and HTTPS image URLs.
- No database migration required.

### v0.7.7 — Public Menu Integration
- Added a public restaurant menu endpoint using restaurant slugs.
- Added public category and available product retrieval.
- Added multilingual product description retrieval.
- Hidden inactive categories and unavailable products from public menus.
- Prevented access to inactive or archived restaurant menus.
- Connected the public menu frontend to the database API.
- Removed hardcoded sample products and localStorage menu loading.
- Added restaurant-specific public menu titles and details.
- Added clean restaurant slug routing through Apache rewrite rules.
- Preserved the existing four-language menu interface, search and sorting.

### v0.7.6 — Admin Panel Integration
- Connected the restaurant admin panel to the PHP JSON API.
- Added session-aware login and logout.
- Added CSRF-protected write requests.
- Added authenticated restaurant selection.
- Connected product listing, creation, editing, duplication, deletion and availability.
- Connected category listing, creation, renaming and deletion.
- Connected restaurant profile settings.
- Added API error handling and session-expiration handling.
- Removed automatic demo-data seeding from the admin panel.
- Preserved the existing admin panel layout and interactions.

### v0.7.5 — Product Management API
- Added authenticated product listing and creation endpoints.
- Added product detail, update and deletion endpoints.
- Added category assignment validation within each restaurant.
- Added product prices, image URLs, availability and sorting controls.
- Added multilingual product descriptions for sq, en, tr and de.
- Added transactional product and translation updates.
- Added batch product reordering with restaurant ownership validation.
- Enforced restaurant membership and owner/admin write permissions.
- Reused the existing products and product_translations tables; no new migration required.

### v0.7.4 — Menu & Category API
- Added authenticated category listing and creation endpoints.
- Added category detail, update and deletion endpoints.
- Added category ordering and active/inactive controls.
- Added batch category reordering with transaction safety.
- Enforced restaurant membership and owner/admin write permissions.
- Prevented category deletion while products are assigned to it.
- Reused the existing categories database table; no new migration required.


### v0.7.3 — Restaurant Management API
- Added authenticated restaurant listing and detail endpoints.
- Added restaurant creation with automatic unique slug generation.
- Added restaurant profile updates and active/inactive status management.
- Added archive support without deleting restaurant data.
- Added restaurant membership and owner/admin permission checks.
- Added validation for restaurant contact and website fields.
- Added transactional restaurant creation and owner membership assignment.
- Enforced per-user restaurant access on management endpoints.


### v0.7.2 — Authentication System
- Added user registration and login API endpoints.
- Added secure password hashing and verification.
- Added PHP session management with HttpOnly and SameSite cookies.
- Added CSRF token protection for state-changing authentication requests.
- Added login and registration rate limiting.
- Added authenticated user session endpoint.
- Added logout endpoint and session ID regeneration.
- Added hashed identifier and IP tracking for authentication attempts.


### v0.7.1 — Database Architecture
- Added the initial MySQL database schema.
- Added users and restaurant membership relationships.
- Added restaurant categories and products.
- Added multilingual product descriptions for sq, en, tr and de.
- Added Standard and Professional plan records.
- Added restaurant plan assignment history.
- Added a CLI migration runner with migration tracking.
- Added database-level restaurant/category ownership integrity.


### v0.7.0 — Backend Foundation
- Added the initial PHP backend structure.
- Added PDO-based MySQL/MariaDB connection handling.
- Added environment-variable and private configuration support.
- Added a centralized JSON response system.
- Added an API health endpoint.
- Added private backend directory protection.
- Added private configuration files to .gitignore.


### v0.6.2 — Final Frontend Audit
- Added rollback handling when browser storage writes fail.
- Strengthened product name, category, price and image URL validation.
- Added website URL validation to restaurant settings.
- Protected category and product operations against failed saves.
- Improved asynchronous product image preview handling.



### v0.6.1 — Product Image Preview
- Added live product image previews in the restaurant admin panel.
- Added HTTP/HTTPS image URL feedback.
- Added image loading and error states.
- Preserved the existing product data structure.



### v0.6.0 — Interactive Frontend
- Added public menu search.
- Added price and alphabetical sorting.
- Added translated search and sorting controls in four languages.
- Improved mobile menu controls.
- Added product duplication to the restaurant admin panel.



### v0.5.8 — Final Audit
- Corrected QR menu statistics.
- Strengthened JSON backup validation.
- Added duplicate ID and plan name checks.
- Validated imported email addresses and HTTP/HTTPS URLs.
- Improved compatibility with older activity log records.


### v0.5.8 — Final Audit
- Added Albanian, English, Turkish and German product name fields.
- Added separate multilingual product descriptions.
- Public menu displays product translations according to the selected language.
- Added fallback support for missing translations and legacy products.
- Fixed duplicate German translation dictionary entry.


### v0.1.0 — UI Foundation
- Initial frontend structure.
- Landing page foundation.
- Responsive layout.

### v0.1.1 — Dark Neon Identity
- Black and deep purple color palette.
- Neon purple accents.
- QR logo and favicon.
- Dedicated theme stylesheet.

### v0.1.2 — Main Design Refinement
- Improved mobile and tablet layouts.
- Refined responsive spacing.
- Improved mobile navigation.
- Added keyboard accessibility.
- Added reduced-motion support.

### v0.2.0 — Landing Page
- Complete landing page structure.
- Product hero section.
- Platform benefits and features.
- Three-step how-it-works section.
- Standard and Professional pricing cards.
- Final call-to-action section.
- Responsive layouts.

### v0.4.1 — Admin & Public Menu Integration
- Connected the restaurant admin panel to the public menu.
- Added a shared localStorage data source.
- Added automatic migration from the previous admin storage key.
- Public menu now displays admin-managed products and categories.
- Unavailable products are hidden from customers.
- Restaurant name and description are synchronized.
- Added live updates when the admin changes data in another browser tab.
- Added a placeholder for products without images.
- Still a frontend-only demo; no server-side database yet.

### v0.4.0 — Restaurant Admin Panel Frontend
- Added a dedicated restaurant administration panel.
- Added dashboard statistics and recent menu items.
- Added menu item creation, editing, deletion and availability controls.
- Added category creation, renaming and deletion.
- Added restaurant profile settings.
- Added QR code preview for the local demo menu.
- Added responsive desktop, tablet and mobile layouts.
- Added browser-based demo persistence using localStorage.
- No backend or real user authentication yet.

### v0.3.2 — Mobile Header & Instant Language Switching
- Refined mobile header sizing and spacing.
- Prevented overlap between logo, language selector, CTA and hamburger menu.
- Added compact responsive layout for small mobile screens.
- Fixed instant language switching on the main website.
- Preserved original text to support switching between languages repeatedly.
- Fixed demo menu language selector integration.
- Corrected German product descriptions.

### v0.3.1 — Unified Four-Language System
- Removed Serbian language support.
- Added German language support.
- Standardized Albanian, English, Turkish and German across the website and demo menu.
- Added a shared flag-only language selector.
- Language dropdown displays flags and language names.
- Language preference is shared between website and demo menu.
- Added persistent language selection.

### v0.3.0 — Public Restaurant Menu
- Added a separate public restaurant menu page.
- Added responsive restaurant header and branding.
- Added product cards with images, descriptions and prices.
- Added interactive category filtering.
- Added Albanian, English, Turkish and German translations.
- Added responsive mobile layout.
- Added sample Bella Restaurant menu data.

### v0.2.2 — UI Alignment & Navigation Fixes
- Fixed benefit icon alignment inside icon containers.
- Restored sticky header behavior while scrolling.
- Made the full mobile navigation row clickable.
- Improved mobile navigation spacing and touch targets.

### v0.2.1 — Icon System & Pricing Clarity
- Integrated Lucide SVG icon library.
- Replaced decorative Unicode interface symbols.
- Standardized icon sizing and stroke styles.
- Made QR sticker packs mandatory in both packages.
- Added minimum order quantity of 10 stickers.
- Clarified package totals including sticker packs.

## Technology

- HTML5
- CSS3
- Vanilla JavaScript
- PHP 8.4+
- MySQL / MariaDB
- PDO
- JSON API
- Lucide Icons

## Project Structure

- `api/` — Public API endpoints
- `api/auth/` — Authentication API endpoints
- `api/restaurants/` — Restaurant management API endpoints
- `api/categories/` — Category management API endpoints
- `api/products/` — Product management API endpoints
- `api/public/` — Public restaurant menu endpoints
- `backend/` — Private PHP backend
- `backend/config/` — Private configuration
- `backend/src/` — Backend classes and access-control helpers
- `backend/migrations/` — Database migrations
- `backend/bin/` — Backend CLI tools
- `assets/` — Frontend assets
- `admin/` — Restaurant admin panel
- `platform/` — Platform administration panel

## Environment Configuration

The application supports three environments:

- development
- test
- production

Configure the environment using server environment variables.

The `.env.example` file is a reference template only. QMenuFy does not
automatically load `.env` files.

In production, set `APP_ENV=production`, `APP_DEBUG=false`,
a valid `APP_URL`, and the `QMENUFY_DB_*` database variables
through your hosting control panel.

Run the environment check from the project root:

    php backend/bin/environment-check.php

Run the static release audit:

    php backend/bin/audit.php

## Development

Run:

    python -m http.server 8000

Open:

    http://127.0.0.1:8000

## Pricing

- Standard: €29 + €5 mandatory QR sticker pack = €34
- Professional: €39 + €5 mandatory QR sticker pack = €44
- QR sticker minimum order: 10 pieces

## Roadmap

- v0.1 — UI Foundation
- v0.1.1 — Dark Neon Identity
- v0.1.2 — Main Design Refinement
- v0.2 — Landing Page
- v0.2.1 — Icon System & Pricing Clarity
- v0.2.2 — UI Alignment & Navigation Fixes
- v0.3.0 — Public Restaurant Menu
- v0.3.1 — Unified Four-Language System
- v0.3 — Public Restaurant Menu
- v0.4 — Restaurant Admin Frontend
- v0.5 — Main Admin Frontend
- v0.6 — Interactive Frontend
- v0.7 — Backend Foundation
- v0.8 — Full Integration
- v0.9 — Business & Security
- v1.0 — Production Release


## v0.7.10 — Security & Data Integrity Audit

- Added centralized HTTP security response headers.
- Added HTTPS Strict-Transport-Security response header.
- Hardened JSON request body size validation.
- Fixed product name validation for non-string JSON values.
- Removed user-controlled field names from validation errors.
- Preserved prepared SQL statements and restaurant ownership checks.
- No database migration required.


## v0.7.11 — Backend Release Candidate

- Fixed security class bootstrap loading order.
- Added a CLI release-candidate audit tool.
- Added checks for PHP version and required backend classes.
- Added API endpoint and migration structure checks.
- Added configuration and upload protection checks.
- Documented local audit limitations when no database is configured.
- No database migration required.

### Release Candidate Audit

Run:

    php backend/bin/audit.php

This audit checks local code structure and PHP loading. It does not replace live database, authentication, multi-restaurant or browser-based integration testing.
