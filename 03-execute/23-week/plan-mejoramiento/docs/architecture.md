# Mobility Aids System Architecture

**Project:** Mobility Aids (`mobility-aids`)
**Reviewed:** 2026-12-03
**Status:** Current implementation description; specification gaps and acceptance limits are called out explicitly.
**Academic reference:** SENA ADSO training record 3239137; Acta No. 18-2026 is the documented requirements reference.

## 1. Scope

Mobility Aids is a technical-aids bank management project. It maintains a catalog and inventory, beneficiaries, loan and line-item return history, and summary information. It also includes a public presentation site and a public information-request form. The project remains in local academic development and acceptance work; this document does not claim production readiness.

## 2. Runtime architecture

```mermaid
flowchart LR
    Visitor[Public visitor] -->|HTML CSS JavaScript| Page[Static site page/]
    Page -->|POST /api/information-requests| Laravel[Laravel API api/]
    Operator[Admin or manager] -->|React Router SPA| React[Administrator app app/]
    React -->|Axios JSON + Bearer token| Laravel
    Laravel -->|Eloquent, validation, transactions| MySQL[(MySQL 8.4)]
    Compose[infra/docker-compose.yml] -->|Starts MySQL only| MySQL
    Seed[Python demo seeder] -->|Authenticated API requests| Laravel
```

The public site is not fully isolated from the API: its informational pages are static, but its information-request form posts to Laravel and writes to `information_requests`. No React application or API proxy is involved in that public page.

## 3. Components

### 3.1 React administrator (`app/`)

React 18 and Vite provide a browser single-page application. `app/src/App.jsx` routes to login, dashboard, technical aids, loans, returns, beneficiaries, inventory, reports, and settings. The authenticated layout uses a shared navigation shell, search, notifications, and logout.

`app/src/services/api.js` creates an Axios client with `VITE_API_URL` (default `http://localhost:8000/api`) and attaches a stored Sanctum bearer token. The application calls current unversioned `/api` routes. The settings screen has UI panels but no matching settings API route. The recovery control currently displays an unavailable message even though Laravel has password-recovery routes.

### 3.2 Laravel API (`api/`)

Laravel 13.42.0 runs with PHP 8.4.0 in the inspected local environment; the package constraints are PHP `^8.3` and Laravel `^13.17`. `api/routes/api.php` defines unversioned routes and `api/bootstrap/app.php` configures Laravel's public health endpoint at `/up` and JSON rendering for API paths.

Controllers validate requests and return JSON. Eloquent models persist records. `LoanController` uses database transactions and `lockForUpdate()` around relevant loan, return, and maintenance operations. `InformationRequestRegistrar` provides UUID idempotency and safe handling of duplicate requests.

The current API does not implement `/api/v1`, `/health`, or all target-contract endpoints. See [`api-contract.md`](api-contract.md) for the full route inventory and gaps.

### 3.3 Database

The local inspected MySQL server is 8.4.13. `infra/docker-compose.yml` declares the `mysql:8.4` service, host port `3380` to container port `3306`, a health check, and named persistent volume `mobility_aids_mysql_data`. Laravel reads its connection from `api/.env`; the API example defaults to SQLite, while the Compose example describes MySQL. These are separate environment configurations and must be aligned by a local developer.

All 19 repository migrations reported `Ran` in the inspected database on 2026-12-03. The relational model, constraints, schema diagram, support tables, and backup safeguards are in [`data-model.md`](data-model.md).

### 3.4 Public website (`page/`)

The public site is static HTML, CSS, and JavaScript. `page/index.html`, `page/styles.css`, and `page/script.js` render the public presentation, official categories, benefits, process, and promotional content. `page/solicitar-informacion.html`, `page/request.js`, `page/request.css`, and `page/request-errors.js` implement the public request module. The phone validation library and country flags are self-hosted under `page/vendor/` and `page/assets/flags/`.

The information form submits JSON to `http://127.0.0.1:8000/api/information-requests`. It uses client idempotency, E.164 phone validation, a 500-character message limit, field-level validation display, rate-limit/schema messages, and a receipt that is shown only when Laravel returns a successful saved-record receipt. The migration is applied in the inspected local database.

### 3.5 Demonstration-data tool (`tool/`)

`tool/seed_demo_data.py` uses the authenticated Laravel API; it does not connect to MySQL directly, run migrations, delete records, or create users. It previews by default and requires `--apply` to create deterministic catalog records. The five category records must already exist. Offline tests validate tool behavior; a live seeder run and the 5,000-record performance target have not been verified as part of this review.

## 4. Current communication paths

| Client | Current path | Authentication |
|---|---|---|
| React login | `POST /api/login` | Public; email and password |
| React protected views | `/api/beneficiaries`, `/api/technical-aids`, `/api/technical-aid-categories`, `/api/loans`, `/api/reports/summary`, and related routes | `auth:sanctum`; role checks vary by controller |
| Public form | `POST /api/information-requests` | Public; rate limited |
| API health | `GET /up` | Public Laravel health route |
| Python catalog seeder | `/api/login`, category listing, aid list/create, logout | Uses existing Admin credentials |

The public form and React browser are separate origins during local development. `api/config/cors.php` allows explicit localhost origins by default, including `Authorization`; credentials are disabled. `PUBLIC_SITE_ORIGINS` can replace the defaults, so configure it as a comma-separated exact-origin list if using alternate ports.

## 5. Domain behavior and data integrity

- Technical aids reference a category and track total, available, maintenance, and active state.
- Loans belong to a beneficiary and an authenticated user; each line stores reference/category snapshots and a due date.
- Loan status is computed as `open`, `overdue`, or `closed` from loan lines and UTC time.
- A line return is recorded on `loan_lines`, not a separate return table. Return condition selects available or maintenance inventory.
- Public information requests are standalone records, not linked to login accounts or beneficiary rows.
- MySQL checks constrain inventory totals; database foreign keys restrict deletion of loan history. The application additionally uses transactions and row locks in loan/return paths.

These describe implemented paths, not proof that every specification acceptance criterion passes. The specification requires manager-only loans/returns, no beneficiary deletion, and overdue sorting by descending lateness; the current code accepts Admin and Manager for loans/returns, allows deleting a beneficiary with no loan history, and orders overdue rows by due date ascending.

## 6. Authentication, authorization, and open security gaps

Sanctum personal access tokens are issued by login and attached as `Authorization: Bearer ...`. The `User` model hashes passwords and hides password/remember-token fields from serialization. Logout deletes the current token. Login accepts email, not the target specification's username. The login action does not set an 8-hour token expiry.

`auth:sanctum` protects the grouped API routes. `CheckRole` middleware is registered as an alias, but the route group uses authentication middleware; some controller actions perform explicit role checks. Technical-aid mutations and maintenance completion require Admin. Loan create/return allow Admin and Manager. Beneficiary CRUD, category listing, loan reads, and reports do not have a complete per-role policy matching the specification.

**Open high-priority discrepancy:** `POST /api/register` is public, creates a `manager`, and issues a token. The specification requires administrator-managed manager provisioning. Do not treat the current registration behavior as an accepted security design. The related proposed auth transition and its limits are recorded in [`D8`](proposals/D8-authentication-transition-decision.md).

API error responses are not globally normalized. Controllers mix Laravel validation payloads, direct `message` responses, `abort(...)`, and the public-request endpoint's safe codes/tracking IDs. The API-wide standard error proposal is not implemented; see [`D9`](proposals/D9-error-response-decision.md).

## 7. Infrastructure, local startup, and environment

| Service | Default local address | Started by |
|---|---|---|
| Static public site | `http://localhost:4177/` | `python -m http.server 4177 --bind 0.0.0.0` from `page/` |
| React/Vite | `http://localhost:5173/` or Vite's printed alternate | `npm run dev -- --host 0.0.0.0` from `app/` |
| Laravel API | `http://127.0.0.1:8000` | `php artisan serve --host=127.0.0.1 --port=8000` from `api/` |
| MySQL Compose | host port `3380` | Compose service only |

`iniciar-mobility-aids.ps1` starts the three application servers in separate PowerShell windows. It does not start MySQL, install packages, create environment files, generate an app key, run migrations, seed data, or configure firewall rules. Compose is not a complete application orchestration. Full commands and safe setup notes are in [`LOCAL_SETUP.md`](LOCAL_SETUP.md).

Relevant variables are `APP_KEY`, `APP_ENV`, `APP_DEBUG`, Laravel `DB_*`, `VITE_API_URL`, optional `PUBLIC_SITE_ORIGINS`, and Compose `DB_*`. Administrator seeding additionally uses `MOBILITY_ADMIN_*`. Never put secret values in tracked documentation; consult the `.env.example` templates without copying actual `.env` contents into documentation.

## 8. Repository structure

```text
plan-mejoramiento/
├── app/src/                  React pages, layouts, services, styles, assets
├── api/app/                  Laravel models, controllers, middleware, services
├── api/routes/               API and web routes
├── api/database/             Migrations, seeders, factories
├── api/tests/                PHPUnit feature and unit tests
├── page/                     Static site and information-request form
├── page/tests/               Node tests for phone validation and safe errors
├── infra/                    MySQL Compose definition and example environment
├── tool/                     API seeder and Python tests
└── docs/                     Specification, plans, ADRs, evidence, guides
```

## 9. Architectural decisions and requirement authority

Four accepted ADRs are in [`adr/`](adr/): mandatory stack, inventory concurrency, history/logical deletion, and MySQL selection. The architecture target requires React/Vite, PHP/Laravel, Docker infrastructure, MySQL 8.4, and a separate static site. Actual Compose only defines MySQL; the other servers run locally. D8/D9 and the API contract decision file are proposals/transition records; do not treat proposal text as an implemented change.

The [`constitution.md`](constitution.md) and [`spec.md`](spec.md) remain the academic requirement sources. Implementation and gaps are reconciled in [`tasks.md`](tasks.md) and [`audits/documentation-audit-2026-12-03.md`](audits/documentation-audit-2026-12-03.md).

## 10. Verification snapshot and limitations

On 2026-12-03, `php artisan migrate:status` showed all 19 migrations as `Ran`; Laravel reported MySQL 8.4.13; `information_requests` existed. The full API suite passed 101 tests / 424 assertions using PHPUnit's SQLite in-memory database. The public-site Node suite passed six tests, the Python seeder suite passed seven tests, and the app production build passed with a large-chunk warning. The public character counter was exercised in headless Edge for empty, 4, 14, 100, and 500 characters, a rejected 501st character, insertion, deletion, and reset.

These checks do not demonstrate complete end-to-end acceptance. The 5,000-record search timing, repeatable automated concurrency, full authorization matrix, API contract parity, mobile administrator networking, and production deployment remain unverified or incomplete. The dated November 26 evidence files remain historical snapshots and should not be read as today's runtime status.
