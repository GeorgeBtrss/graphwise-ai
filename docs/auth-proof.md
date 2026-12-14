# Isolated Managed Auth proof

This is an integration experiment, not an accounts rollout. Nothing mounts the
proof routes in `server/src/app.ts`, and the production frontend does not import
the proof page. The standalone server binds only to `127.0.0.1:3401`, refuses
`NODE_ENV=production`, and accepts only the isolated branch's Auth URL. It never
connects to the graph database or changes graph ownership.

## Isolation

- Git branch: `codex/neon-auth-proof`
- Neon project: `tiny-dust-81779097` (`graphwise`)
- Proof branch: `br-steep-forest-bf9s9p6z` (`graphwise-auth-proof`)
- Production branch remains `br-orange-smoke-bfm81fk0` and is not configured for Auth.
- Auth URL: `https://ep-lively-paper-bfq6h819.neonauth.c-5.us-west-2.aws.neon.tech/graphwise/auth`

The proof branch is a copy-on-write child of production. No application graph
rows are read or written by this experiment. Its compute is capped at 0.25 CU
and retains the free plan's default idle suspension behavior.

## GitHub setup

Register a separate OAuth application named **Graphwise Auth Proof**:

- Homepage: `http://localhost:5401`
- Callback: `https://ep-lively-paper-bfq6h819.neonauth.c-5.us-west-2.aws.neon.tech/graphwise/auth/callback/github`

Add its client ID and secret to GitHub provider settings on **graphwise-auth-proof**
in Neon. Do not store those credentials in this repository. The proof permits
only GitHub sign-in; email/password is disabled on the branch. Neon's default
shared Google provider is not exposed by the proof.

## Run

Install with `pnpm install --frozen-lockfile`, then `pnpm build`.

In a PowerShell terminal:

```powershell
$env:AUTH_PROOF_BASE_URL = 'https://ep-lively-paper-bfq6h819.neonauth.c-5.us-west-2.aws.neon.tech/graphwise/auth'
node server/dist/auth/proof.js
```

In another terminal:

```powershell
pnpm --filter @graphwise/client exec vite --config auth-proof.vite.config.ts
```

Open `http://localhost:5401/auth-proof.html`. The dedicated Vite config disables
environment-file loading. No production credentials or database URL are needed.
`AUTH_PROOF_COOKIE_SECRET` is optional; if omitted the server generates a fresh
random secret in memory, so existing proof sessions may need refreshing after restart.

## Verification

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @graphwise/client exec vite build --config auth-proof.vite.config.ts
pnpm exec playwright test --config tests/auth-proof.playwright.config.ts
```

The separate browser suite contacts the real managed Auth branch, and is not part
of the normal offline PR suite. It checks anonymous access, forged sessions,
session restoration while signed out, and origin/provider restrictions. Unit tests
exercise the actual SDK proxy against upstream response fixtures, including expiry,
revocation, multiple cookies, and provider failures.

Real GitHub sign-in, authenticated reload, protected access, sign-out, and denial
after sign-out were verified manually against the isolated branch on December 13,
2026. Those checks used the real provider, not mocked OAuth responses.

Results so far: lint, typecheck, the normal production build, the separate proof
build, all 68 unit tests, and all three real-branch browser tests passed. The SDK
fixture tests also validate OAuth verifier exchange, signed-cookie integrity,
expiry/revocation handling, and multi-cookie sign-out. Production `/health` still
returns `ok`, production `/api/proof/private` returns 404, and Neon reports Auth
is not enabled on the production branch.

The first returned OAuth attempt had `error=state_mismatch` and remained signed
out; protected access correctly returned 401. A fresh sign-in completed using the
already-authorized GitHub account, without bypassing state validation. The proof
then showed the signed-in user, and the protected endpoint returned 200. Reloading
restored the session and protected access still returned 200. Sign-out changed the
UI to signed out and protected access returned 401, both immediately and after a
further reload. The earlier state mismatch's cause was not established; do not
describe the first attempt as successful or claim every OAuth edge case is covered.

Only the proof branch and localhost services were used. No production deployment,
production Auth enablement, graph access, or ownership migration was performed.

## SDK findings

Both workspaces pin `@neon/auth` to `0.8.2`. Its exported `/server` toolkit supports
the Hono adapter without implementing OAuth exchange, JWT validation, or cookie
signing ourselves. The toolkit is beta; keep the version pinned for this proof.
The private endpoint forces upstream session verification instead of trusting a
cached session-data cookie. Auth/session tokens are not returned by that endpoint.

Installation currently reports an upstream peer mismatch: the SDK pins
`@better-fetch/fetch` to `1.3.2`, while resolved Better Auth core `1.7.30` requests
`1.3.3`. No overrides or extra dependencies were added to hide it. Record actual
integration results before choosing whether this version is ready for rollout.
