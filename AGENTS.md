# Graphwise

Visual architecture graphing web app: an interactive node-graph editor with an AI chat panel that reads the current graph as context. This repo is being rebuilt from vanilla JS into a typed full-stack app, and doubles as a portfolio piece for containerization and CI/CD.

## Stack

- **Frontend (`client/`):** TypeScript, React, Vite, `@xyflow/react` (React Flow), Zustand, Tailwind, shadcn/ui
- **Backend (`server/`):** TypeScript, Hono (or Fastify), Zod for validation, Drizzle ORM, Postgres
- **AI:** Anthropic SDK, server-side only, streamed responses
- **Testing:** Vitest (unit), Playwright (e2e)
- **Infra:** Docker (multi-stage), docker-compose, GitHub Actions, GHCR

## Commands

Use pnpm. Run from the repo root.

- Install: `pnpm install`
- Dev (client + server + db): `docker compose up` or `pnpm dev`
- Lint: `pnpm lint`
- Typecheck: `pnpm typecheck`
- Unit tests: `pnpm test`
- E2E tests: `pnpm test:e2e`
- Build: `pnpm build`
- DB migrate: `pnpm db:migrate`

Before reporting a task as done, run lint, typecheck and unit tests, and show the results.

## Hard rules

1. **Never call Anthropic API from client code.** The API key lives only on the server. The chat panel talks to `POST /api/chat`.
2. **Validate every request body and query with Zod** at the route boundary. Share schemas between client and server from `packages/shared` where possible.
3. **No `any`.** If a type is actually unknown, use `unknown` and narrow it.
4. **Never read, edit or commit `.env` files.** Add new variables to `.env.example` with a comment, and document them in the README.
5. **No new dependencies without asking.** State the package, why it's needed, and any lighter alternative.
6. **Don't rewrite files wholesale to make a small change.** Use targeted edits.
7. **Database changes go through migrations only.** Never edit the schema without generating one.

## Domain vocabulary

Use these names consistently in code, UI strings, routes and DB columns:

- **graph** (not "map")
- **label** (not "category")
- **node** / **edge** (React Flow terms)
- **folder** for home-screen grouping

The old codebase had cascading bugs from renames (map to graph, category to label). If you find leftover old names, flag them instead of silently fixing them.

## Data model

Persisted graph records include `ownerId`, `collaborators`, `shareSlug`, per-graph custom labels, and folder membership. localStorage was the old store; Postgres is the source of truth now. Provide a one-time import path for existing localStorage data.

## Code conventions

- Function components and hooks only. One component per file, named exports.
- Keep Zustand stores small and split by concern (graph, ui, chat). Components select the minimum state they need.
- Server code is layered: route, then service, then repository. Routes contain no business logic.
- Handle null and missing data explicitly. Previous null-guard omissions caused bugs.
- Errors: throw typed errors in services, map them to HTTP responses in one middleware.
- Comments explain why, not what.

## Testing expectations

- New service logic gets a Vitest test.
- New user-facing flows get a Playwright test (create graph, add node, connect edge, rename label, AI chat).
- Fix bugs with a failing test first when practical.

## Docker and CI/CD

- Dockerfiles are multi-stage, run as a non-root user, and pin base image versions.
- `docker compose up` must bring up the app and Postgres from a clean clone.
- Expose `GET /health` and use it for container health checks.
- GitHub Actions on every PR: lint, typecheck, unit tests, then Playwright against the compose stack.
- On merge to `main`: build the image, scan it (Trivy), push to GHCR, deploy.
- Secrets come from GitHub Actions secrets or the host's environment, never from the repo.
- Explain any change to Dockerfiles or workflows in your summary. The owner needs to understand and be able to defend these files.

## Working style

- For anything touching more than 3 files, propose a plan and wait for approval before editing.
- Explain a bug and its cause before fixing it.
- Show full diffs for review. Keep commits small and focused.
- Prefer boring, well-documented solutions over clever ones.