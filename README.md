# Graphwise

A visual architecture graph editor built with React, TypeScript, Hono, and
PostgreSQL. Create graphs, edit nodes and edges, save them through the API, and
reopen them later. AI chat is currently a placeholder; it does not call a model.

## Quick start

With Docker Desktop running:

```sh
docker compose up --build
```

Open http://localhost:3001. Compose starts Postgres, applies migrations, and
starts Graphwise after the database is ready. The app runs as a non-root user.
Graph access requires GitHub sign-in. Configure `AUTH_BASE_URL` (the managed
Auth URL), `APP_ORIGIN` (the exact browser origin), and `AUTH_COOKIE_SECRET`
(32+ random characters) in the process environment. Without auth configuration,
health remains available but graph access fails closed. For this milestone,
use only the isolated Auth branch; production has not been configured or deployed.
See [Accounts and private graphs](docs/accounts.md) for testing and rollout limits.

For hot reload, testing, and configuration, see [Development](docs/development.md).
For pipeline behavior and publishing, see [CI/CD](docs/ci-cd.md).
For free hosting and automatic releases, see [Deployment](docs/deployment.md).
The separate [Managed Auth proof](docs/auth-proof.md) runs only on localhost
against an isolated Neon branch. `AUTH_PROOF_BASE_URL` selects that branch's
public Auth URL; optional `AUTH_PROOF_COOKIE_SECRET` keeps proof sessions valid
across local restarts (otherwise a fresh random secret is generated per run).
Supply these through the process environment, never committed environment files.

Deployment uses repository variable `DEPLOY_ENABLED` and production-environment
variables `RENDER_SERVICE_ID` and `PRODUCTION_URL`. Its secrets are
`RENDER_API_KEY` and `DATABASE_URL`; see the deployment guide for where to store
them. None belong in committed environment files.

## Repository layout

```text
client/                  React frontend and its unit tests
server/                  Hono API, services, repositories, database, migrations
packages/shared/         Shared Zod schemas and TypeScript types
tests/                   Test configuration and browser tests
  e2e/                   Playwright user flows
  playwright.config.ts   Local development-server browser tests
  playwright.compose.config.ts  Production-container browser tests
  vitest.config.ts       Unit-test configuration
infra/                   Dockerfile and Compose test overrides
docs/                    Development and CI/CD guides
legacy/                  Archived vanilla app and its original documentation
.github/workflows/       GitHub Actions pipeline
compose.yaml             Default app and database startup
```

Run all pnpm commands from the repository root. Package management, linting,
formatting, and the shared TypeScript configuration remain here for standard
workspace tooling. Unit tests stay next to the code they exercise.

## Project status

Graph editing and PostgreSQL persistence work end to end. Containers and CI
are configured, including Trivy scanning and GHCR image publishing on `main`.
Automatic deployment targets Render Free and Neon Free once their account
settings and GitHub secrets are configured. Accounts, sharing
controls, custom-label editing, legacy-data import, and real AI chat are future
milestones. See [AGENTS.md](AGENTS.md) for contribution rules.

The old app is retained in [legacy/](legacy/) with its [original README](legacy/README.md).
