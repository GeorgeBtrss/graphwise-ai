# Accounts and private graphs

GitHub sign-in and private graphs shipped in PR #5. Production uses Neon
Managed Auth and the `0001_accounts.sql` migration. The [release workflow](deployment.md)
applies pending migrations before deploying the tested image to Render.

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
errors (503). POST, PUT, PATCH and DELETE require the configured Origin.
Responses are not cached.
Only GitHub sign-in, sign-out, session reads, and the SDK callback are exposed.

`app_users` maps unique managed Auth subjects to application UUIDs without
copying credentials. Graph creation derives ownership from that verified account.
All graph operations filter by owner. Inaccessible IDs return 404. Bodies
cannot set owner, collaborator, folder, or sharing metadata. Collaborators and
share slugs grant no access in this milestone. Chat requires authentication too.

## Workspace API

The list includes `nodeCount` and `edgeCount` calculated in PostgreSQL.
The browser filters and sorts these summaries locally. Opening a graph still
uses the full graph response.

| Request | Body | Success |
| --- | --- | --- |
| `PATCH /api/graphs/:id` | Only `name` | 200 with graph ID |
| `POST /api/graphs/:id/duplicate` | Only `name` | 201 with new ID and Location header |
| `DELETE /api/graphs/:id` | None | 204 with no body |

Names are trimmed and must contain 1–120 characters. Duplication reads the
owned graph and inserts the copy in a single statement. The new graph keeps
the original format version, content and labels. The database supplies fresh
identity and timestamps and defaults for sharing and folder fields.

## Existing graphs

The generated `0001_accounts.sql` migration adds accounts, an ownership foreign
key, and an owner/update-time index. Legacy null owners remain null and never
appear in authenticated lists or direct reads/updates. No automatic claiming
is provided. Before applying this migration to another database, audit non-null owner IDs:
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

For a real two-account check, use separate browser profiles and disposable
graphs. Verify that each account sees only its own list and receives 404 for
the other account's graph ID. Sign out, reload, and verify that graph requests
return 401. Keep session cookies and credentials out of reports.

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

After deployment, production GitHub sign-in, reload, save, reopen, undo/redo
and sign-out passed with one account. Anonymous graph requests returned 401.
All four pre-existing graphs remained unchanged and unassigned.

The integrated localhost app and standalone proof both use port 5401; stop one
before running the other.
