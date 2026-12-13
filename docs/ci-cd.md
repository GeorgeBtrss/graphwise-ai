# CI and container publishing

`.github/workflows/ci.yaml` runs on every pull request and push to `main`.
First it runs lint, typecheck, and unit tests. Only after they pass does it build
the production Compose stack, migrate an empty test database, and run Playwright
against the built frontend and API. Trivy then scans the same image and fails
the run on any HIGH or CRITICAL vulnerability. Container logs and browser
diagnostics are retained on failures; test containers and volumes are removed
after every run. You can also run these checks with **Run workflow** in Actions.

On a push to `main`, a successful container job saves the tested image as a
short-lived artifact. A separate publishing job loads that exact image and
pushes it to `ghcr.io/georgebtrss/graphwise-ai` with the full commit SHA and
`latest` tags. It does not rebuild between testing and publishing. Only this
job has package-write permission, and it uses GitHub's built-in `GITHUB_TOKEN`;
no personal access token is required. Fork pull requests never publish images.
Actions are pinned to commit SHAs and the scanner is pinned to an image digest.

Require the **checks** and **containers** jobs in the repository's `main` branch
protection settings so merges wait for them. GitHub settings are not changed by
these files. An optional `deploy` job follows publishing when repository
variable `DEPLOY_ENABLED` is `true`. It applies migrations to Neon, triggers the
commit-tagged image on Render, waits for the release, and checks public health.
See [free deployment setup](deployment.md) for account configuration and secrets.
