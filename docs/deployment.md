# Free deployment: Render + Neon

The app runs on a Render **Free** web service using the image already tested,
scanned, and published to GHCR. Postgres runs on **Neon Free**. Keep both
accounts on their free plans. Render can sleep after 15 idle minutes, so the
first request after inactivity may take about a minute. Neon also scales down
when idle and has storage, compute, and network quotas.

## One-time setup

1. Create a Neon Free project named `graphwise`, using PostgreSQL 17. Choose a
   region near the Render service. Copy the **direct, unpooled** connection
   string with TLS enabled (`sslmode=require`); this is a secret. The current
   app opens at most one database connection per instance, so this direct URL
   is sufficient for the demo and can also be used by migrations.
2. Create the Render service from the Blueprint at `infra/render.yaml`, or
   create a Free web service from the existing image
   `ghcr.io/georgebtrss/graphwise-ai:latest`. Configure `/health` as its health
   check and `PORT=3001`. Set its secret `DATABASE_URL` to the Neon connection
   string. Do not create a Render Postgres instance: its free database expires.
3. Create a GitHub Actions environment named `production`, restricted to the
   `main` branch. Store these **environment secrets** there:

   | Secret           | Value                                                                     |
   | ---------------- | ------------------------------------------------------------------------- |
   | `DATABASE_URL`   | The same direct Neon TLS connection string                                |
   | `RENDER_API_KEY` | A Render API key permitted to trigger and read this service's deployments |

4. Set these **environment variables** in the same `production` environment:

   | Variable            | Value                                                              |
   | ------------------- | ------------------------------------------------------------------ |
   | `RENDER_SERVICE_ID` | The Render service ID, starting with `srv-`                        |
   | `PRODUCTION_URL`    | Its HTTPS origin, such as `https://graphwise-example.onrender.com` |

5. Finally set the **repository Actions variable** `DEPLOY_ENABLED=true`.
   This switch is repository-scoped because GitHub evaluates the job condition
   before loading environment variables. Leave it unset until all configuration
   above is complete. Do not add secrets to the repository or paste them into
   issue/PR comments. The application does not load environment files.

The initial Render service may become reachable before the database is
migrated. The first enabled main-branch deployment below applies the schema
before triggering the new release. Configure [GitHub sign-in](accounts.md)
on Render with the production Auth URL, exact application origin and stable
cookie secret. Health can pass even when authentication is unavailable.

## Each deployment

The existing workflow runs lint, typecheck, unit tests, production-container
browser tests, and Trivy. After publishing succeeds on a push to `main`, the
`deploy` job:

1. Validates configuration and pulls the full commit-SHA image from GHCR.
2. Runs that image's `dist/db/migrate.js` against Neon. A failed migration stops
   deployment. No source build or development dependencies are used here.
3. Sends Render the exact commit-tagged image URL, rather than deploying
   whichever image `latest` happens to reference later.
4. Polls the returned deployment ID for up to 15 minutes. A failed or canceled
   release fails the workflow; starting a deploy is not reported as success.
5. When Render reports it live, requests the production `/health` endpoint and
   requires `{ "status": "ok" }`.

Migration and Render secrets are available only to the deployment job, never
to PR checks or the published image. Main-branch workflow runs are serialized
so two pipeline deployments cannot migrate and release concurrently. Free
Render services do not support pre-deploy commands, which is why migrations
run in GitHub Actions.

Manual workflow runs currently execute checks only. To retry a failed
deployment, rerun the failed GitHub job; do not rebuild or manually move the
commit tag. To stop future automatic releases, remove `DEPLOY_ENABLED` or set
it to `false`.

## Verify a release

Open the site normally and confirm the HTML revalidates (`Cache-Control: no-cache`).
Only Vite JS and CSS bundles under `/assets/` with an eight-character hash
receive a one-year immutable lifetime. Keep unversioned files outside this
naming pattern. Already-open tabs need a navigation or reload to pick up a
release. Save edits before refreshing. A page cached before this policy first
ships may need a one-time hard refresh.

Check that signed-out graph requests return 401 and session responses use
`no-store`. Sign in, reopen a saved graph after reload, then sign out and
confirm the workspace clears.

## Failures and rollback

A failed migration does not trigger a Render deployment. A failed Render
release or health check fails CI. The script never automatically rolls back
the database: future schema changes must remain compatible with the previously
running app until the new release is healthy. Use Render's dashboard to select
a previous working deploy only after checking schema and access compatibility.
Restrict public access before any rollback to a version without authentication.
Keep access restricted until owner checks are verified again.

Resources: [Render image deployment](https://render.com/docs/deploying-an-image),
[Render Free limits](https://render.com/docs/free), and
[Neon Free limits](https://neon.com/pricing).
