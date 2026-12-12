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

For hot reload, testing, and configuration, see [Development](docs/development.md).
For pipeline behavior and publishing, see [CI/CD](docs/ci-cd.md).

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
Hosting and automatic deployment still need a destination. Accounts, sharing
controls, custom-label editing, legacy-data import, and real AI chat are future
milestones. See [AGENTS.md](AGENTS.md) for contribution rules.

The old app is retained in [legacy/](legacy/) with its [original README](legacy/README.md).
