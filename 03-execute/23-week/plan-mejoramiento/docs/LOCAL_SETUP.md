# Local Development Setup

**Reviewed:** 2026-12-03
**Scope:** Windows PowerShell local development. These instructions do not configure production or expose the services publicly.

## 1. Components and prerequisites

| Requirement | Purpose | Version evidence |
|---|---|---|
| PHP and Composer | Laravel API | Project requires PHP `^8.3`; local review used PHP 8.4.0. |
| Node.js and npm | React/Vite and public-site phone bundle/tests | Local review used Node 24.17.0 and npm 11.13.0. |
| Python | Public HTTP server and offline seeder/tests | Local review used Python 3.14.10; seeder supports Python 3.10+. |
| MySQL or Docker Desktop/Compose | Persistent application database | Project Compose uses `mysql:8.4` on host port 3380. |
| Git | Repository checkout | Required to obtain project source. |

The current `infra/docker-compose.yml` starts **MySQL only**. It does not start Laravel or Vite. The public site is static and served by Python's HTTP server.

## 2. Repository layout

Run commands from the indicated directory; the root PowerShell script expects `page/`, `app/`, and `api/` together:

```text
plan-mejoramiento/
├── api/                    Laravel API, migrations, and PHPUnit tests
├── app/                    React/Vite administrator
├── page/                   Static public site and Node tests
├── infra/                  MySQL Compose definition and environment template
├── tool/                   Python API seeder and offline tests
├── docs/                   Specifications and technical documentation
└── iniciar-mobility-aids.ps1
```

## 3. Install dependencies

From a PowerShell window at the repository root:

```powershell
Set-Location api
composer install

Set-Location ..\app
npm ci

Set-Location ..\page
npm ci

Set-Location ..
```

Use the lockfiles with `npm ci` so installed frontend dependencies match the repository. The Python seeder uses the standard library and has no package-install step.

Do not run `composer setup` blindly against a database with existing data: the Laravel Composer script includes environment initialization and `php artisan migrate`. Use the explicit steps below so the selected local database is clear before schema changes.

## 4. Configure local environment

Create local environment files only when they do not already exist. Never overwrite an existing `.env` file, and do not commit these files.

```powershell
if (-not (Test-Path api\.env)) { Copy-Item api\.env.example api\.env }
if (-not (Test-Path app\.env)) { Copy-Item app\.env.example app\.env }
if (-not (Test-Path infra\.env)) { Copy-Item infra\.env.example infra\.env }
```

`api/.env.example` defaults to SQLite and uses database-backed sessions, cache, and queues. `app/.env.example` sets `VITE_API_URL=http://localhost:8000/api`. The Docker example uses MySQL, host port `3380`, and placeholder credentials that must be replaced locally.

For the MySQL Compose setup, edit the private `infra/.env` and `api/.env` so the database name, username, and password values match. In `api/.env`, set `DB_CONNECTION=mysql`, `DB_HOST=127.0.0.1`, and `DB_PORT=3380`; use the same database/user/password as in the Compose variables. Keep the root password private and do not paste `.env` contents into tickets or docs. Set `APP_KEY` by running `php artisan key:generate` from `api/` after creating the local file.

If `PUBLIC_SITE_ORIGINS` is omitted, Laravel CORS allows these explicit local origins: `http://localhost:4177`, `http://127.0.0.1:4177`, and `http://localhost:5173`. The React development server can select another port if 5173 is occupied; add that exact origin to the private Laravel environment if needed, then clear config cache. Do not use a wildcard origin or enable credentials for this local token-based client.

### Environment variable reference

| Variable | File / consumer | Required when |
|---|---|---|
| `APP_KEY` | `api/.env`, Laravel | Required for Laravel encryption; generate once per local environment. |
| `APP_ENV`, `APP_DEBUG`, `APP_URL` | `api/.env`, Laravel | Set local values for development; disable debug outside local environments. |
| `DB_CONNECTION` | `api/.env`, Laravel | Required; `sqlite` is the template default, `mysql` selects MySQL. |
| `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | `api/.env`, Laravel | Required for MySQL; match local database configuration. |
| `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `DB_ROOT_PASSWORD` | `infra/.env`, Compose | Required to start the Compose MySQL service; values are private local settings. |
| `VITE_API_URL` | `app/.env`, Vite | Optional; defaults to `http://localhost:8000/api`. |
| `PUBLIC_SITE_ORIGINS` | `api/.env`, Laravel CORS | Optional comma-separated list of exact browser origins. |
| `MOBILITY_ADMIN_NAME`, `MOBILITY_ADMIN_USERNAME`, `MOBILITY_ADMIN_EMAIL`, `MOBILITY_ADMIN_PASSWORD` | `api/.env`, `UserSeeder` | Required only when explicitly running the administrator seeder. |
| `MOBILITY_ADMIN_EMAIL`, `MOBILITY_ADMIN_PASSWORD` | Process environment, Python seeder | Optional alternative to interactive login prompts. |

## 5. Start the database and prepare schema

Start only the MySQL service from the repository root when using Docker:

```powershell
docker compose --env-file infra/.env -f infra/docker-compose.yml up -d mysql
```

The service publishes MySQL on `127.0.0.1:3380` and stores data in the named `mobility_aids_mysql_data` volume. This command does not run Laravel migrations or start the application servers.

Before running a migration, confirm the database host and name, inspect `php artisan migrate:status`, and ensure the target is the intended local database with an appropriate backup. For a fresh authorized local database, the standard command from `api/` is `php artisan migrate`. This documentation review did not run migrations. Do not use `migrate:fresh`, `db:wipe`, or volume deletion to resolve setup issues.

The default `DatabaseSeeder` creates a generic factory user and seeds categories; it is not safe to assume that generic user is an administrator. `UserSeeder` provisions an Admin from `MOBILITY_ADMIN_*` environment values and fails if they are missing. Do not use real credentials in tracked files. Seeders are separate commands and are not run by the startup script.

## 6. Start the application services

Open three PowerShell windows from the project root, or use the convenience script described below.

### Public site

```powershell
Set-Location page
python -m http.server 4177 --bind 0.0.0.0
```

Open `http://localhost:4177/`. The public information form is `/solicitar-informacion.html` and posts to the Laravel API.

### React administrator

```powershell
Set-Location app
npm run dev -- --host 0.0.0.0
```

Open the URL printed by Vite, normally `http://localhost:5173/`; use that same URL plus `/login` for sign-in. If 5173 is busy, Vite may choose another port. Its origin must be permitted by Laravel CORS.

### Laravel API

```powershell
Set-Location api
php artisan serve --host=127.0.0.1 --port=8000
```

The configured health route is `http://127.0.0.1:8000/up`. The React and public clients default to API base `http://localhost:8000/api` and the public form endpoint `http://127.0.0.1:8000/api/information-requests`, respectively.

### One-command Windows startup

From the repository root:

```powershell
.\iniciar-mobility-aids.ps1
```

The script opens separate PowerShell windows and starts the static public server, Vite, and Laravel. It binds the public server and Vite to `0.0.0.0`, but Laravel to `127.0.0.1`. It does not start MySQL, configure firewall rules, install dependencies, create `.env` files, generate keys, run migrations, or seed data. The script is for local development, not production deployment.

## 7. Run tests and build

```powershell
Set-Location api
php artisan test

Set-Location ..\page
npm test

Set-Location ..
python -m unittest discover -s tool -p "test_*.py" -v

Set-Location app
npm run build
```

Laravel's `phpunit.xml` uses SQLite `:memory:` for its tests; they do not target the configured MySQL database. On 2026-12-03, the observed results were 101 API tests / 424 assertions, six public-site Node tests, and seven Python seeder tests passing. The Vite build passed with a warning for a chunk larger than 500 kB. These results do not replace end-to-end or full acceptance testing.

## 8. Local URLs and ports

| Service | Default |
|---|---|
| Public site | `http://localhost:4177/` |
| React/Vite administrator | `http://localhost:5173/` (may increment if occupied) |
| React login | `<actual Vite URL>/login` |
| Laravel API | `http://127.0.0.1:8000` |
| MySQL Compose host port | `127.0.0.1:3380` |

All are local development addresses. The startup script's Laravel loopback binding does not provide LAN/mobile API access. No public deployment URL is configured in this repository.

## 9. Stop local services

Press `Ctrl+C` in each server terminal. Stop the optional MySQL service with `docker compose --env-file infra/.env -f infra/docker-compose.yml stop mysql` if it is no longer required. `stop` stops the service but preserves its named volume; do not remove the volume as a cleanup shortcut.

## 10. Troubleshooting

| Issue | Check |
|---|---|
| Port 4177 occupied | Identify the listener and either stop it deliberately or choose a different site port and update the URL. |
| Vite starts on another port | Use its printed URL and include that exact origin in `PUBLIC_SITE_ORIGINS`; then run `php artisan optimize:clear` in `api/`. |
| API unavailable | Check the Laravel terminal, port 8000, and `/up`; verify `VITE_API_URL` and the public form's API URL. |
| MySQL connection refused | Confirm Docker/MySQL is running, port 3380 is published, and API MySQL variables match Compose values. Do not reveal `.env` output. |
| Missing table | Check `php artisan migrate:status` and the selected database. Review the exact migration and obtain approval before changing a database with existing data. |
| CORS blocked | Inspect the browser Origin and OPTIONS response. Use explicit origins and allow the needed request headers; do not set `*` or enable credentials as a workaround. |
| Login says invalid credentials | Confirm the account and use email/password; the API does not currently implement the target username login. |
| Information form returns 422 | Use field errors; validate required fields, E.164 phone, and message maximum 500. |
| Information form returns 429 | Wait for the IP-based rate-limit period to expire. |
| Information form returns 503 | Use the safe response code and tracking ID for server-side diagnostics; do not expose stack traces or submitted form values. |

For architecture, routes, schema, and current gaps see [`architecture.md`](architecture.md), [`api-contract.md`](api-contract.md), [`data-model.md`](data-model.md), and the [current audit](audits/documentation-audit-2026-12-03.md).
