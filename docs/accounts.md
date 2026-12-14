# Accounts and private graphs

This milestone is isolated on `codex/neon-auth-proof`. Production Auth,
production database migrations, deployment settings, and deployed code remain
unchanged. Do not merge to main: the existing workflow automatically applies
migrations and deploys after a main merge.

## Configuration

Inject `AUTH_BASE_URL`, `APP_ORIGIN`, and a stable random `AUTH_COOKIE_SECRET`
of at least 32 characters through the host environment. No environment files
are needed. The browser and Hono use the same origin. In Vite development use
`http://localhost:5173`; for Compose use `http://localhost:3001`. Add the exact
origin to the isolated Neon branch's trusted domains. GitHub's registered
redirect remains the managed Auth URL followed by `/callback/github`; the
application's subsequent callback is `/api/auth/callback`.

Missing configuration never enables anonymous graphs. Partial configuration
fails validation. Public health remains available without auth configuration.
The SDK owns OAuth exchange and cookies. Graph endpoints always verify sessions
upstream, reject missing/expired sessions (401), and fail closed on provider
errors (503). POST/PUT require the configured Origin. Responses are not cached.
Only GitHub sign-in, sign-out, session reads, and the SDK callback are exposed.

`app_users` maps unique managed Auth subjects to application UUIDs without
copying credentials. Graph creation derives ownership from that verified account.
List/read/update queries filter by owner; inaccessible IDs return 404. Bodies
cannot set owner, collaborator, folder, or sharing metadata. Collaborators and
share slugs grant no access in this milestone. Chat requires authentication too.

## Existing graphs

The generated `0001_accounts.sql` migration adds accounts, an ownership foreign
key, and an owner/update-time index. Legacy null owners remain null and never
appear in authenticated lists or direct reads/updates. No automatic claiming
is provided. Before a future production migration, audit non-null owner IDs:
the foreign key deliberately rejects IDs without a matching application account.

For explicit assignment later, review a concrete list of graph UUIDs and the
verified target application account UUID, then prepare an approved data
migration restricted to those IDs and `owner_id IS NULL`. Review row counts and
rehearse it on an isolated database before any production action. Do not infer
ownership from graph names, the first sign-in, or an unverified email address.
Legacy localStorage import remains a separate milestone.

## Tests

```powershell
$env:COMPOSE_DISABLE_ENV_FILE = '1'
docker compose -p graphwise-accounts-test -f compose.yaml -f infra/compose.test.yaml up --build -d --wait
pnpm test:e2e:compose
Get-Content tests/accounts-postgres.mjs -Raw | docker compose -p graphwise-accounts-test -f compose.yaml -f infra/compose.test.yaml exec -T app /nodejs/bin/node --input-type=module
```

The test overlay supplies a separate PostgreSQL volume, port 3301, and an auth
fixture on port 3501. The fixture issues disposable opaque sessions to browser
contexts; the application still uses its real SDK proxy and session middleware.
The fixture is not included in the runtime image, and no bypass/test-login
endpoint exists in the application. Its HTTP URL is allowed solely as an
explicit configured test upstream. Do not expose the fixture publicly.

CI runs the same browser tests and PostgreSQL ownership assertions. The
PostgreSQL script refuses any connection string other than the local Compose
database. Normal `pnpm test` does not contact a managed Auth service.

Before rollout, separately review production OAuth credentials, trusted domain,
stable cookie secret, migration/backfill decision, and rollback. A code rollback
to the old unauthenticated graph API would expose graphs again; keep the service
inaccessible during such a rollback. No rollback or deployment is automated by
this milestone's auth code.

## Verification results (December 14, 2026)

Lint, typecheck, all 73 unit tests, and the application build passed.

The isolated Compose stack built and applied migrations successfully. All seven
browser tests passed against its production image, including two-account access,
sign-out, late-save isolation, empty history after account change, edge constraints,
undo/redo, deletion, and saving/reopening. Real PostgreSQL assertions passed for
account uniqueness, server-assigned ownership, cross-account reads/writes,
ownerless isolation, and foreign-key enforcement.

Real GitHub sign-in was also verified on the integrated application at localhost
port 5401, using only the existing proof Auth branch and the local test database.
A graph with a node was created and saved, the session restored after reload,
and the graph reopened with its node intact. Sign-out cleared the editor; reload
stayed signed out. Two-account testing used the fixture, not two real GitHub
accounts. The original historical OAuth state mismatch remains unexplained.

Read-only production checks returned health `ok` and `/api/auth/session` 404.
No production migration, Auth enablement, push, merge, or deployment occurred.
The integrated localhost app and standalone proof both use port 5401; stop one
before running the other.
