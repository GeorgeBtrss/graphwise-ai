**This project was built using Claude**

# Graphwise

## React + Hono rebuild

The active app is in `client/`, `server/`, and `packages/shared/`. The vanilla
app is archived in `legacy/`; the sections below describe that older app.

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

The Dockerfile pins Node 22.24.0, builds both workspaces in a separate stage,
and uses `pnpm deploy --legacy --prod` to copy only the API's production
dependencies, compiled files, migrations, and the built frontend into the final
image. The runtime is a digest-pinned distroless Node 22 image on Debian 13,
without a shell or package manager. Its non-root user (UID 65532) runs both the
app and migrations. `GET /health`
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
docker compose -p graphwise-container-check -f compose.yaml -f compose.test.yaml up --build -d --wait
pnpm test:e2e:compose
docker compose -p graphwise-container-check -f compose.yaml -f compose.test.yaml down
```

`compose.test.yaml` removes the database's host port, changes the app port, and
uses a separate project volume so existing local graphs remain untouched. Its
port override requires Docker Compose 2.24.4 or newer. These browser tests use
the production frontend served by Hono; they do not start a Vite development
server. The final command stops the test stack and retains its volume.

## CI and container publishing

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
these files. Hosting and automatic deployment still need a selected destination
and its credentials; this workflow currently stops after GHCR publishing.

Visual architecture maps for developers. Build and explore software architecture as an interactive node graph, with AI assistance powered by Claude.

---

## Running locally

ES modules require a local server — you can't open `index.html` directly from the filesystem.

```bash
# Option 1 — Python (no install needed)
python3 -m http.server 3000

# Option 2 — Node.js serve
npx serve .

# Option 3 — VS Code
# Install the "Live Server" extension, right-click index.html → "Open with Live Server"
```

Then open `http://localhost:3000`.

---

## File structure

```
graphwise/
│
├── index.html              # Shell: all HTML, loads CSS + JS
│
├── styles/
│   ├── base.css            # CSS variables, reset, shared buttons, toast, animations
│   ├── home.css            # Home view (map grid, cards, empty state)
│   ├── editor.css          # Editor header, view mode
│   ├── canvas.css          # Canvas stage, node cards, arrow menu
│   ├── panels.css          # Right panel, category rows
│   ├── modals.css          # All modals, color picker, confirm dialogs
│   └── ai.css              # AI chat panel
│
└── scripts/                     # Load order matters — see index.html <script> tags
    ├── utils.js            # Pure helpers: genId, escHtml, deriveTheme, clamp
    ├── storage.js          # Persistence layer — swap internals here for a backend
    ├── colors.js           # PRESETS palette, DEFAULT_CATEGORIES, catTheme, catById
    ├── modals.js           # Modals.open/close, showToast
    ├── panels.js           # Panels.toggle, Panels.resetAll
    ├── categories.js       # Categories.render/add/rename/delete
    ├── colorpicker.js      # ColorPicker modal logic
    ├── canvas.js           # Canvas: viewport, pan, zoom, drag, drawArrows, renderAll
    ├── arrows.js           # Arrows: add/edit/delete modal, context menu
    ├── nodes.js            # Nodes.renderOne, NodeModal (add/edit/delete)
    ├── editor.js           # Editor.open/goHome, view mode, title/desc sync
    ├── home.js             # Home.render, createNew, delete, miniPreview
    ├── ai.js               # AI chat panel, Claude API, applyMap
    └── main.js             # Boot: load storage, init listeners, render home
```

---

## Adding a backend (Supabase)

All persistence goes through `js/storage.js`. The public interface (`Storage.getAll`, `Storage.save`, `Storage.delete`, `Storage.getById`) is already async. To add Supabase:

1. Create a Supabase project at [supabase.com](https://supabase.com)
2. Add the Supabase client to `index.html`:
   ```html
   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js"></script>
   ```
3. Replace the `localStorage` internals in `Storage.getAll`, `Storage.save`, `Storage.delete` with Supabase calls
4. Nothing else changes — every other file calls `Storage.*` and stays untouched

The data model already has `ownerId`, `folderId`, `isPublic`, `shareSlug`, and `version` fields with `null` defaults, ready for when you need them.

---

## Data model

```js
// Map
{
  id, name, desc,
  ownerId: null,        // → user ID when accounts added
  folderId: null,       // → folder UUID for organisation
  isPublic: false,      // → public sharing flag
  shareSlug: null,      // → URL slug e.g. "my-cool-app"
  collaborators: [],    // → [{userId, role}]
  version: 1,           // → bump on schema changes, drives migrateMap()
  categories: [{ id, name, hex }],
  nodes: [{
    id, icon, title, tag, file,
    catId,              // → references a category
    x, y,              // → canvas position
    items: [],         // → bullet points
    isRoot: false,
  }],
  arrows: [{ id, from, to, label, style }],
  created, updated,
}
```

---

## Tech

- Vanilla HTML, CSS, and JavaScript — no build step, no dependencies
- ES modules for clean file separation
- Claude API (`claude-sonnet-4-20250514`) for AI features
- `localStorage` for persistence (swap to Supabase when ready)
