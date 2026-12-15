# Isolated Managed Auth proof

The proof's OAuth app and Neon branch have been retired. The original setup
below is historical and its URLs no longer work. Use the [account test stack](accounts.md#tests)
for local verification. Results below
describe the proof at the time of testing. Nothing mounts the
proof routes in `server/src/app.ts`, and the production frontend does not import
the proof page. The standalone server binds only to `127.0.0.1:3401`, refuses
`NODE_ENV=production`, and accepts only the isolated branch's Auth URL. It never
connects to the graph database or changes graph ownership.

## Isolation

- Original Git branch: `codex/neon-auth-proof` (merged in PR #5)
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

Before the workaround below, installation reported an upstream peer mismatch: the SDK pins
`@better-fetch/fetch` to `1.3.2`, while resolved Better Auth core `1.7.30` requests
`1.3.3`. The approved scoped override below now resolves that mismatch in the proof.

## Follow-up investigation (December 14, 2026)

The proof previously ignored OAuth errors returned in the page URL. It now shows
an allowlisted recovery message for `state_mismatch` and
`state_security_mismatch`, and a generic message for other errors. Retrying clears
the stale error parameters and invokes a fresh SDK sign-in request. Provider error
details are not echoed. OAuth state validation remains enabled and unchanged.
Browser regressions cover the message after reload, denied protected access,
fresh retry, and unknown errors without reflecting callback details.
The retry regression stubs only the sign-in endpoint response; it verifies the
fresh SDK request and error cleanup, not a new GitHub OAuth round trip.

The original managed-service state failure cannot be diagnosed conclusively:
the branch's Auth log query returned `telemetry_not_enabled` because telemetry is
unavailable in its region. Better Auth documents expiry, replay, and concurrent
flows as possible causes in its [state mismatch reference](https://better-auth.com/docs/reference/errors/state_mismatch).
The later successful fresh sign-in does not establish which caused the first failure.

The dependency warning is a separate confirmed upstream packaging issue, tracked
in [neon-pkgs #1334](https://github.com/neondatabase/neon-pkgs/issues/1334).
Published `@neon/auth@0.8.2` pins Fetch `1.3.2` but permits Better Auth `1.7.30`,
whose core and OAuth provider require Fetch `1.3.3`. Version `0.8.1` has the same
ranges. The upstream main-branch manifest aligns Fetch to `1.3.3`, but `0.8.2`
remains the latest published SDK. A pnpm transitive-only lockfile update did not
resolve the conflict or change the lockfile. No overrides, extra dependencies,
peer-warning suppression, or unpublished SDK builds were introduced.

At this stage, accounts rollout was paused pending a dependency fix. The UI
recovery fix alone did not resolve that packaging conflict or prove the cause
of the historical OAuth error. The approved workaround below addresses the
dependency conflict; production remains unchanged.

Follow-up checks passed: lint, typecheck, all 68 unit tests, all five isolated
proof browser tests, the normal build, and the dedicated proof build. The two
new browser regressions failed before the UI fix and passed afterward. Read-only
production checks returned `/health` 200 (`ok`) and `/api/proof/private` 404.

## Approved scoped dependency workaround

On December 14, 2026, the owner approved this temporary pnpm workspace override:

```yaml
overrides:
  "@neon/auth@0.8.2>@better-fetch/fetch": "1.3.3"
```

It changes only the SDK's Fetch dependency to match Better Auth's exact peer
requirement and the Fetch version in Neon's upstream main-branch manifest.
The SDK stays at `0.8.2`; no direct dependencies, bare Better Auth client,
unpublished builds, or warning suppression were added. This is a locally
validated workaround, not an official published SDK fix. The regenerated
lockfile no longer includes Fetch `1.3.2`.

After restarting both proof services and refreshing Vite's dependency cache,
a fresh real GitHub sign-in completed on the first attempt. The signed-in user
had protected access (200); reload restored the session and access remained 200.
Sign-out returned the UI to signed out and protected access to 401. A further
reload remained signed out with protected access denied (401). The browser used
the already-authorized GitHub account, with no mocked OAuth responses. This
does not establish the cause of the earlier historical state mismatch.

Validation passed with the override: fresh strict peer installation and frozen
lockfile strict installation (no peer warnings), lint, typecheck, all 68 unit
tests, all five proof browser tests, and both the normal and dedicated proof
builds. Production read-only checks still returned health `ok` and proof route
404. No Dockerfiles, workflows, production settings, or database schemas changed.

To remove the workaround: inspect a newer published SDK's manifest, upgrade the
SDK in both workspaces, delete this exact override, regenerate the lockfile, and
repeat strict installation, checks, and the real provider flow on the isolated
branch before proposing any production rollout. Do not remove the override while
the published SDK still selects incompatible peers.
