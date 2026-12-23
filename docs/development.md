# Development

Use Node 22.14+ and pnpm. TypeScript stays on version 6 for compatibility with
the installed ESLint integration. `pnpm-workspace.yaml` permits the existing
esbuild dependency's install script, which is needed by the build tools.

For the complete container stack, run `docker compose up --build` and open
`http://localhost:3001`. Compose waits for Postgres, runs the checked-in Drizzle
migrations as a one-shot service, and starts the app only after they succeed.
The database volume survives container restarts.

For development with hot reload:

```sh
pnpm install
docker compose up -d postgres
pnpm db:migrate
pnpm dev
```

Open `http://localhost:5173` for hot reload. Create a graph, name it, add nodes, edit their
labels, and drag between handles to connect them. Select nodes or edges and
press Backspace to delete them. Save explicitly with **Save graph**. Return to
**Graphs** to reopen a saved graph, including after a page reload. Unsaved
changes prompt before leaving; failed saves keep the draft available to retry.

Postgres is the source of truth. The API uses the same local database URL as
the migration config. Set `DATABASE_URL` in the host environment to override it;
`PORT` defaults to 3001. No environment file is loaded by the app. Compose uses
development database credentials on its private network and binds published
ports to localhost. A production host must provide its own `DATABASE_URL`.

`infra/Dockerfile` pins Node 22.24.0, builds both workspaces in a separate stage,
and uses `pnpm deploy --legacy --prod` to copy only the API's production
dependencies, compiled files, migrations, and the built frontend into the final
image. The runtime takes Node 22 from a digest-pinned official Alpine image.
Alpine's package manager installs the runtime libraries (including musl),
certificates and release metadata into a separate filesystem. This keeps
Trivy's package inventory accurate and leaves out Debian glibc (CVE-2026-146838),
the shell and package managers. Fresh builds use the signed Alpine 3.25
repositories, so package revisions can change. The build stage still uses Debian. Check any future
native dependencies for musl compatibility before deploying them.
The non-root user (UID 65532) runs both the app and migrations. `GET /health`
drives the image health check. Postgres is pinned to 17.12. The build context
excludes environment files, dependencies, Git history, and the legacy app.

Graph endpoints: `GET /api/graphs`, `POST /api/graphs`,
`GET /api/graphs/:id`, and `PUT /api/graphs/:id`. Saves accept only name,
nodes, and edges. Updates preserve ownership, collaborators, sharing, folder
membership, and custom labels. Accounts, sharing controls, custom-label editing,
and importing legacy localStorage data remain separate milestones. Existing
legacy browser data is left untouched.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The Playwright suite builds and starts its own API and Vite processes, and
requires the migrated Postgres database to be running. Ports 3001 and 5173 must
be free. It exercises real database persistence and creates uniquely named test
graphs in the configured database.

To test the actual container image with an isolated database and port 3301:

```sh
docker compose -p graphwise-container-check -f compose.yaml -f infra/compose.test.yaml up --build -d --wait
pnpm test:e2e:compose
docker compose -p graphwise-container-check -f compose.yaml -f infra/compose.test.yaml down
```

`infra/compose.test.yaml` removes the database's host port, changes the app port, and
uses a separate project volume so existing local graphs remain untouched. Its
port override requires Docker Compose 2.24.4 or newer. These browser tests use
the production frontend served by Hono; they do not start a Vite development
server. The final command stops the test stack and retains its volume.

The Docker build deploys server production dependencies with `--no-optional`.
Better Auth's optional peers otherwise pull workspace development tools such as
Drizzle Kit and Vitest into the runtime, including old esbuild binaries. Drizzle
ORM and Postgres remain direct runtime dependencies; compiled migrations use
the ORM migrator, not Drizzle Kit. Development and migration-generation tools
remain available in the build workspace.

`infra/check-runtime.mjs` fails the image build if known development tools remain
in the deployed tree or the deployed auth/database modules cannot load. The
container migration and browser checks verify behavior with optional packages
omitted. Trivy still scans the final image and fails on HIGH/CRITICAL findings;
no scanner exclusions or vulnerability suppressions are used. Revisit runtime
packaging if a future feature requires an optional native dependency.
