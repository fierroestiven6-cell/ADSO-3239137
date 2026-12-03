# Mobility Aids

**Technical Aids Bank for Mobility** is an SENA ADSO project (training record **3239137**) for managing a mobility-aids catalog, beneficiaries, inventory, loans, returns, maintenance, and public information requests.

The repository at `03-execute/23-week/plan-mejoramiento` contains three application surfaces: a React administrator, a Laravel JSON API, and a static public website. The public site is static except for its information-request form, which posts to Laravel and persists records in MySQL.

> **Project status (2026-12-03):** core application modules and local services are present; all 19 database migrations are recorded as applied in the inspected MySQL 8.4.13 database. The available automated suites pass. Contract gaps remain, including public manager registration, missing most-requested reporting, unnormalized API errors, and incomplete role enforcement. This is a local academic project, not a production deployment or final acceptance claim.

## Project purpose and scope

The project addresses the administrative work involved in cataloging mobility aids, tracking availability, associating equipment with beneficiaries, and preserving loan and return history. Administrators and managers use the protected React application. Beneficiaries are records in the system; they do not log in. Visitors can read the public website and submit an information request.

The project objectives in the specification are to maintain the catalog and five predefined categories, register and search beneficiaries, process loans and individual returns, monitor overdue items, preserve history, and report demand. The demand report remains a requirement; the implemented report endpoint currently returns summary counts only.

Academic requirements and their implementation status are kept distinct in [the specification](docs/spec.md), [the task register](docs/tasks.md), and the [current documentation audit](docs/audits/documentation-audit-2026-12-03.md).

## Modules and implementation status

| Module | Current behavior and interface | Backend and data | Status and limits |
|---|---|---|---|
| Authentication | React login uses email and password; bearer token is stored by the frontend auth service. The password-recovery UI currently says recovery is unavailable. | `POST /api/login`, `POST /api/register`, password recovery routes; Sanctum personal access tokens; `users`, `personal_access_tokens`, `password_reset_codes`. | Login works at source level. Registration is public and creates a manager, contrary to the administrator-provisioning requirement; this is an open security gap. Token expiry is not configured by the login action. |
| Dashboard | `/` displays summary cards, inventory, and operational information. | `GET /api/reports/summary`, loans and technical aids; `loans`, `loan_lines`, `technical_aids`, `beneficiaries`. | Implemented UI/API path; full end-to-end acceptance is not established. |
| Technical aids and categories | Catalog list, search, filters, create/update, image handling, and deactivation screens. | `/api/technical-aids`, `/api/technical-aid-categories`; `technical_aids`, `technical_aid_categories`. | Mutations check for Admin in the controller; reads require authentication. Category data is created by a Laravel seeder, not a category API write route. |
| Inventory and maintenance | Inventory view and maintenance completion action. | Technical-aid counts; return and completion actions in `LoanController`. | Maintenance counts are tracked. A return may send an item to `available` or `maintenance`; Admin can complete maintenance. |
| Beneficiaries | List, create, edit, and delete controls. | `/api/beneficiaries`; `beneficiaries`, `loans`. | Authenticated routes. Delete is rejected with `409` when loan history exists, but deletion with no loan history is allowed, contrary to the specification. |
| Loans and returns | Create and inspect loans, confirm individual returns, and view return history. | `/api/loans`, `/api/loans/{id}`, `/api/loans/{loanId}/items/{itemId}/return`; `loans`, `loan_lines`, `technical_aids`. | Transactions and row locks are used. Admin and Manager checks exist for create/return. Full acceptance and automated simultaneous concurrency remain incomplete. |
| Overdue items | Dashboard and loan views consume overdue loan data. | `GET /api/loans/overdue`; unreturned `loan_lines`. | Implemented; endpoint results are ordered by due date ascending, unlike the target requirement for greatest lateness first. |
| Reports | Reports view shows summary metrics. | `GET /api/reports/summary`; counts from loans, returns, beneficiaries, and technical aids. | The date-range “most requested aids” report is not implemented; the summary route has no Admin-only role check. |
| Settings | Account, preference, and security panels are present in the React UI. | No settings API route is present. | Interface only; server-side settings persistence is not implemented. |
| Public information request | `page/solicitar-informacion.html` validates required fields, international phone, message length, and idempotency; it displays a receipt only after API confirmation. | `POST /api/information-requests`; `InformationRequestController`, registrar and model; `information_requests`. | Migration is applied. A synthetic live submission returned `201` and was confirmed stored. The endpoint is public and rate limited. |

## Technology stack

Versions below come from the project manifests or the local environment used for this review; ranges in manifests remain the dependency constraints.

| Technology | Verified version / constraint | Use |
|---|---|---|
| PHP | Local PHP 8.4.0; Composer constraint `^8.3` | Laravel API |
| Laravel | Runtime 13.42.0; Composer constraint `^13.17` | API, routing, ORM, migrations, validation |
| Laravel Sanctum | Composer constraint `^4.0` | Bearer personal access tokens |
| MySQL | Local server 8.4.13; Compose image `mysql:8.4` | Persistent relational database (InnoDB) |
| React / React DOM | 18.3.1 | Administrator interface |
| Vite | Runtime build 6.4.6; package constraint `^6.0.7` | React development server and production build |
| Axios | Package constraint `^1.7.9` | React API client |
| PHPUnit | Composer constraint `^12.5.12` | Laravel tests |
| Node.js / npm | Local Node 24.17.0 / npm 11.13.0 | JavaScript tooling |
| Python | Local Python 3.14.10; seeder requires Python 3.10+ | Offline API seeder and tests |
| Static website | HTML, CSS, JavaScript; `libphonenumber-js` bundle | Public site and information-request form |
| Docker Compose | MySQL service only | Optional local MySQL container |

## Architecture

```mermaid
flowchart LR
    Visitor[Visitor browser] -->|HTML, CSS, JS| Public[Static public site: page/]
    Public -->|POST /api/information-requests| API[Laravel API: api/]
    Admin[Administrator or manager browser] -->|React + Vite| App[Admin application: app/]
    App -->|JSON over HTTP, Sanctum bearer token| API
    API -->|Eloquent and transactions| DB[(MySQL 8.4)]
    Compose[infra/docker-compose.yml] -->|MySQL container only| DB
    Seeder[tool/seed_demo_data.py] -->|Authenticated HTTP API| API
```

The browser communicates directly with the Laravel API; there is no React server-side rendering or API proxy configured. The API uses `/api` routes, Sanctum bearer tokens for protected routes, controller validation, Eloquent models, and database transactions for inventory changes. The health route is Laravel's `/up`; there is no `/api/v1` route group or `/health` route at present.

## Repository map

```text
plan-mejoramiento/
├── README.md
├── iniciar-mobility-aids.ps1     # Opens public site, Vite, and Laravel windows
├── app/                           # React administrator (src/, Vite, package files)
├── api/                           # Laravel API (app/, routes/, database/, tests/)
├── page/                          # Static public site and public request module
├── infra/docker-compose.yml       # MySQL service only
├── tool/                          # API-based demonstration-data seeder and tests
└── docs/                          # Specifications, architecture, ADRs, evidence, guides
```

The full source layout and data relationships are described in [architecture](docs/architecture.md) and [data model](docs/data-model.md).

## Visual identity and UI decisions

The project has related but distinct style tokens across the administrator, login page, and public site. The meanings below describe the project's design rationale; they are not universal claims about color psychology. Exact values are taken from CSS and JSX. RGB values are the decimal conversion of those hex values.

| Color / surface | HEX | RGB | Rationale and observed use |
|---|---|---:|---|
| Admin primary navy | `#0F172A` | 15, 23, 42 | Main navigation, dark headers, strong text, and application identity. |
| Login navy | `#07182B` | 7, 24, 43 | Login visual panel and deep backgrounds. |
| Public-site navy | `#092A4E` | 9, 42, 78 | Public header, hero, and brand text. |
| Admin amber | `#D97706` | 217, 119, 6 | Primary action and accent token in the dashboard. |
| Admin light amber | `#F59E0B` | 245, 158, 11 | Highlights, active states, and status accents. |
| Login gold | `#E6A000` | 230, 160, 0 | Login actions and decorative emphasis. |
| Public gold | `#D7AD50` | 215, 173, 80 | Public-site accent and identity details. |
| White | `#FFFFFF` | 255, 255, 255 | Cards, forms, text on dark surfaces, and clear content areas. |
| Admin background | `#F8FAFC` | 248, 250, 252 | Main application background. |
| Soft neutral | `#F1F5F9` | 241, 245, 249 | Secondary surfaces and grouped content. |
| Border neutral | `#E2E8F0` | 226, 232, 240 | Borders, separators, and field outlines. |
| Muted text | `#64748B` | 100, 116, 139 | Secondary labels and supporting information. |
| Admin success | `#059669` | 5, 150, 105 | Successful operations and positive status. |
| Public green | `#27845B` | 39, 132, 91 | Public-site positive/status accents. |
| Admin error | `#DC2626` | 220, 38, 38 | Validation errors and critical feedback. |
| Public red | `#B33A3A` | 179, 58, 58 | Public-site error feedback. |
| Admin information | `#2563EB` | 37, 99, 235 | Informational status and supporting cues. |

Navy and gold carry the established Mobility Aids identity; white and neutral grays separate content and support readability; green, red, and blue communicate status. The administrator uses Inter with system fallbacks and Lucide icons. The public website uses Segoe UI/Arial. The login view includes an inclusive family image, branded panel, gold waves and accents, email/password fields, recovery action, sign-in action, and a security message. Responsive rules are present in the app and public CSS. No formal WCAG contrast calculation or complete current-device acceptance was measured in this audit.

## Local setup and development

The complete instructions, safe database setup, environment variables, and troubleshooting are in [Local Development Setup](docs/LOCAL_SETUP.md). The addresses below are local-development defaults, not deployment URLs.

| Service | Default address | How it starts |
|---|---|---|
| Public website | `http://localhost:4177/` | Python HTTP server from `page/` |
| React administrator | `http://localhost:5173/` | Vite from `app/`; selects another port if busy |
| Administrator login | `<Vite URL>/login` | React Router |
| Laravel API | `http://127.0.0.1:8000` | `php artisan serve --host=127.0.0.1 --port=8000` |
| MySQL Compose host port | `127.0.0.1:3380` | `docker compose ... up -d mysql` |

After installing dependencies and configuring local environments, the PowerShell convenience script can open the three application servers:

```powershell
.\iniciar-mobility-aids.ps1
```

It does not start MySQL, generate application keys, install dependencies, or run migrations. `infra/docker-compose.yml` defines only MySQL; it does not orchestrate the API or frontend. The API server binds to `127.0.0.1` in the startup script, so phone/LAN access to the API is not configured by that script.

### Environment variables

Use `.env.example` files as templates and keep real `.env` files, credentials, and tokens private. Do not paste secret values into documentation.

| Variable | Consumer | Purpose / status |
|---|---|---|
| `APP_KEY` | Laravel (`api/.env`) | Required application encryption key; generate locally with `php artisan key:generate`. |
| `APP_ENV`, `APP_DEBUG`, `APP_URL` | Laravel | Environment, debug behavior, and API URL; `APP_DEBUG` must be false outside local development. |
| `DB_CONNECTION` | Laravel | Database driver; `api/.env.example` defaults to SQLite. |
| `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Laravel / Compose | MySQL connection values when using MySQL; align Laravel values with the separate Compose environment. |
| `DB_ROOT_PASSWORD` | Compose | Local MySQL container root password; use a private local value. |
| `PUBLIC_SITE_ORIGINS` | Laravel CORS, optional | Comma-separated allowed browser origins; defaults to localhost ports 4177, 127.0.0.1:4177, and 5173. No wildcard is used and credentials are disabled. |
| `VITE_API_URL` | React (`app/.env`) | Optional API base URL; default is `http://localhost:8000/api`. |
| `MOBILITY_ADMIN_NAME`, `MOBILITY_ADMIN_USERNAME`, `MOBILITY_ADMIN_EMAIL`, `MOBILITY_ADMIN_PASSWORD` | Laravel `UserSeeder` | Required only if explicitly running the admin user seeder; never store these values in tracked files. |
| `MOBILITY_ADMIN_EMAIL`, `MOBILITY_ADMIN_PASSWORD` | Python seeder, optional | Noninteractive credentials; interactive password prompt is preferred. |

The frontend and API require matching local API/database configuration. The public form calls `http://127.0.0.1:8000/api/information-requests` directly.

## Database overview

The inspected runtime database is MySQL **8.4.13**. The repository migrations define users, beneficiaries, aid categories, technical aids, loans, loan lines, password reset codes, Sanctum tokens, and Laravel cache/queue support tables. `information_requests` is now included and its migration is recorded as `Ran` in the inspected database.

Core relationships: one category has many aids; one beneficiary and one responsible user can each relate to many loans; one loan contains loan lines; each line references one aid and stores historical reference/category snapshots. Returns are recorded on `loan_lines` (`returned_at`, `return_condition`); there is no separate return table. `information_requests` is standalone and stores the public form payload, UUID idempotency key, and timestamps without a foreign key to a user.

See [the physical and logical data model](docs/data-model.md) for columns, indexes, foreign keys, constraints, and the ER diagram. A SQL backup is available at `api/mobility_aids_backup_20261128.sql`; it was not inspected for row contents. Backup and restore guidance is documented in [the data model](docs/data-model.md). Never overwrite the retained backup or commit a backup containing personal data.

## API overview

The implemented API base is `/api`, not the target `/api/v1` contract. Main groups:

| Group | Implemented paths |
|---|---|
| Authentication | `POST /api/login`, `POST /api/register`, `POST /api/password/forgot`, `POST /api/password/reset`, protected `POST /api/logout`, protected `GET /api/user` |
| Beneficiaries | Protected resource routes at `/api/beneficiaries` |
| Categories and aids | Protected `GET /api/technical-aid-categories`; protected resource routes at `/api/technical-aids` |
| Loans and returns | Protected `/api/loans`, `/api/loans/overdue`, and `/api/loans/{loanId}/items/{itemId}/return` |
| Maintenance and reports | Protected `/api/technical-aids/{technicalAidId}/maintenance/complete` and `/api/reports/summary` |
| Public requests | Rate-limited `POST /api/information-requests` |
| Health | `GET /up` (Laravel health route), outside the `/api` prefix |

All protected API routes use `auth:sanctum`. Some role checks are explicit in controllers; authorization is not consistently enforced against the specification. Errors are not yet normalized to one `{code, message, details}` envelope. See the [API contract and implementation matrix](docs/api-contract.md) before using or extending routes.

## Public information request workflow

The form is in `page/solicitar-informacion.html` and `page/request.js`. It requires a full name, document type and number, email, international E.164 phone, and a message of at most 500 characters. A client-generated UUID idempotency key prevents duplicate persistence for the same payload. Phone numbering-plan validation is performed in the self-hosted `libphonenumber-js/max` bundle; Laravel independently validates syntax and required fields.

The endpoint allows three requests per minute and ten per day per client IP. It returns `201` only after the registrar returns a persisted record, `422` for invalid fields, `409` for idempotency conflict, `429` when limited, `503` for storage/schema failures, and `500` for unexpected server failures. Server-side failures include a tracking ID and safe message; the UI preserves form values and does not display exception details. The message counter was browser-verified on 2026-12-03 for empty, 4, 14, 100, and 500 characters, attempted character 501, insertion, deletion, and form reset.

The record includes the form fields, generated UUID, idempotency key, and timestamps. No public lookup/list route exists. See [API details](docs/api-contract.md#public-information-requests) and [database details](docs/data-model.md#information-requests).

## Authentication and security notes

- Laravel Sanctum issues bearer tokens; `User` hides password and remember-token properties, and its password is hashed by the model cast.
- Login accepts email and password. The React client attaches a stored bearer token to API requests.
- Public `POST /api/register` assigns the `manager` role and issues a token without requiring an administrator. This contradicts the specification and is a material open authorization risk; do not treat the app as production-ready.
- Technical-aid writes and maintenance completion check Admin in controllers. Loan create/return allow Admin and Manager. Other authenticated routes do not all enforce the specification's role matrix; in particular, reports are not Admin-only in code.
- CORS defaults are explicit local origins; `Authorization` is allowed, wildcard origins are absent, and credentials are disabled.
- Password recovery routes exist in Laravel but the React recovery control is not integrated.
- API responses are mixed (`message`, Laravel validation format, custom safe public-request responses); the approved standardized error proposal is not applied across the API.

These observations are a source review, not a complete security assessment. See [D8](docs/proposals/D8-authentication-transition-decision.md), [D9](docs/proposals/D9-error-response-decision.md), and the [current audit](docs/audits/documentation-audit-2026-12-03.md).

## Testing and quality checks

The current repository has 12 Laravel `*Test.php` files, two public-site Node test files, and one Python seeder test file. The application React package has no automated test script. The total is 15 test source files across the project; passing tests do not establish complete acceptance coverage.

Latest local results verified for this documentation review:

| Suite / command | Result |
|---|---|
| From `api/`: `php artisan test` | 101 tests, 424 assertions, passed; PHPUnit uses SQLite `:memory:` per `phpunit.xml`. |
| From `page/`: `npm test` | 6 tests passed. |
| From repository root: `python -m unittest discover -s tool -p "test_*.py" -v` | 7 tests passed. |
| From `app/`: `npm run build` | Vite build passed; warning remains that a minified chunk exceeds 500 kB. |

The recorded manual concurrency evidence covers one two-request scenario, not repeatable automated race coverage. The NFR-01 5,000-record search timing has not been measured. See [task evidence](docs/tasks.md) and dated [verification records](docs/evidencias/).

## Backup and data protection

`api/mobility_aids_backup_20261128.sql` is a retained SQL backup. Do not edit, replace, move, or delete it. Create new backups with a unique timestamped filename, verify the resulting file size and SHA-256 hash, restrict access, and do not commit backups containing personal data. Restore only to a separately confirmed target after reviewing the backup and coordinating an approved recovery plan. Detailed commands and precautions are in [the data model](docs/data-model.md#backup-and-restore).

## Troubleshooting

| Symptom | Safe checks |
|---|---|
| Laravel API unavailable | Check the API terminal and `http://127.0.0.1:8000/up`; confirm the Laravel process is listening on port 8000. |
| MySQL connection error | Start MySQL separately or start the Compose MySQL service; compare API `DB_*` values with the Compose environment and confirm port 3380 is listening. Do not run destructive reset commands. |
| CORS failure | Check the browser Origin against `PUBLIC_SITE_ORIGINS`, inspect OPTIONS response headers, and run `php artisan optimize:clear` after changing Laravel config. Do not use wildcard origins. |
| Vite uses another port | Use the URL printed by Vite and set the exact browser origin in CORS if needed. |
| Login returns 401 | Check email/password and whether the user exists; distinguish an API `401` from an actual network failure. Do not put credentials in logs or documentation. |
| Public form returns 422 | Read the field-level validation messages; check E.164 phone and the 500-character limit. |
| Public form returns 429 | Wait for the IP-based limit window to reset. |
| Public form returns 503 | Inspect the safe code and tracking ID, then check database availability/schema and Laravel logs without exposing SQL or personal request values. |
| Browser still uses old public JavaScript | Reload the public page; its module URL is versioned to invalidate stale cached script references. |

## Documentation index

| Document | Purpose |
|---|---|
| [Local setup](docs/LOCAL_SETUP.md) | Prerequisites, environment setup, database, start/stop commands, and troubleshooting. |
| [Architecture](docs/architecture.md) | Components, communication, security boundaries, and repository structure. |
| [Data model](docs/data-model.md) | Current schema, constraints, relationships, ER diagram, backup guidance. |
| [API contract](docs/api-contract.md) | Target contract versus actual routes, payloads, validation, and gaps. |
| [Specification](docs/spec.md) | Ten user stories, business rules, nonfunctional requirements. |
| [Development tasks](docs/tasks.md) | Task dependencies, implementation and acceptance evidence. |
| [Constitution](docs/constitution.md) | Governing principles and project constraints. |
| [Plan](docs/plan.md) | Academic plan and dated milestones. |
| [ADRs](docs/adr/) | Four accepted architecture decisions. |
| [Documentation audit](docs/audits/documentation-audit-2026-12-03.md) | Inventory, current-state reconciliation, traceability and verification record. |
| [Instructor access note](docs/ACCESO_INSTRUCTOR.md) | Dated local demonstration guidance; account details remain unconfirmed. |
| [Seeder guide](tool/README.md) | Safe preview and explicitly applied API catalog seeding. |

The Spanish audits and evidence documents dated 2026-11-26 are historical records, not current runtime status. Proposal files preserve approval history and do not authorize their unimplemented recommendations.

## Known gaps and delivery limits

- Public manager registration conflicts with the required administrator-managed provisioning.
- The API is unversioned `/api`; `/api/v1` and `/health` are absent.
- The target “most requested technical aids” report is absent; only summary statistics are returned.
- Beneficiaries without loan history can be deleted, despite the requirement prohibiting beneficiary deletion.
- Role checks and error response schemas are not consistent across endpoints.
- The settings screen is not backed by settings API routes.
- Docker Compose starts MySQL only; the PowerShell helper starts the three app servers but not MySQL.
- NFR-01 performance and automated concurrency acceptance remain unverified.
- No production deployment, public domain, complete end-to-end acceptance, or final academic acceptance is documented.

Do not infer production readiness from a successful local start, build, or test suite. Keep implementation, academic requirements, and acceptance evidence distinct.
