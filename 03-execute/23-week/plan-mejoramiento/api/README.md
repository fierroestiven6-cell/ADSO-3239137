# Mobility Aids API

This directory contains the Laravel 13 JSON API for the Mobility Aids project. It serves the React administrator and the public information-request form. Local runtime and setup instructions are in [`../docs/LOCAL_SETUP.md`](../docs/LOCAL_SETUP.md); the target API contract and current route gaps are in [`../docs/api-contract.md`](../docs/api-contract.md).

## Local commands

From this directory, install dependencies with `composer install`, prepare a local environment from `.env.example` without overwriting an existing `.env`, configure a supported database, and then use the setup guide for key generation and migrations. The repository's API `.env.example` defaults to SQLite; `infra/docker-compose.yml` provides a separate MySQL 8.4 service. The root startup script does not start MySQL or migrate the database.

Run the API locally with `php artisan serve --host=127.0.0.1 --port=8000`. The Laravel health endpoint is `GET /up`; API routes use the unversioned `/api` prefix. Run tests with `php artisan test`; PHPUnit is configured to use an isolated SQLite in-memory database.

The `POST /api/information-requests` endpoint is public and rate limited. Its schema migration is present and was reported `Ran` in the inspected local MySQL database on 2026-12-03. Do not infer another developer's database state from that local result.
