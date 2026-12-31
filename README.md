# Graphwise

A visual architecture graph editor built with React, TypeScript, Hono, and
PostgreSQL. Create graphs, edit nodes and edges, save them through the API, and
reopen them later. AI chat is currently a placeholder.

## My graphs

Search your private graphs by name or sort by last edit, creation date, or
name. Each card shows the saved node and edge counts and the last edit time.
Select the card to open the editor. Use its **⋯** button for these actions.

- **Organize** moves the graph into one folder, assigns multiple workspace
  labels and pins it above other matching graphs. The star toggles Favorites.
- **Rename** changes only the name and edit time.
- **Duplicate** creates an independent copy of the saved nodes, edges and
  custom node labels. The copy starts unfiled with no workspace labels,
  favorite, pin, collaborators or sharing link.
- **Delete** permanently removes the named graph after confirmation.
  Editor undo cannot restore a deleted graph. Cancel or press Escape to back out.

Create folders or labels in the sidebar. Select a folder before creating a
graph to save it there. Deleting a folder moves its graphs to Unfiled.
Deleting a label clears its assignments. Both operations preserve the graphs.

Choose from 12 preset colours or open the custom picker when creating or
editing a label. Select a label to filter the current view. Search and sort
apply within that view and survive opening a graph and returning to the list.
On narrow screens, open **Workspace** for folders and labels or **Nodes**
to edit the node list in the editor. Close either drawer with Escape or ×.
Use the canvas controls to zoom or fit the graph. Sign out from the account
menu in the upper right.

## Find a node

Open **Nodes** or press **Ctrl+K** (**Cmd+K** on Mac). Search the current
graph by node name, description, detail point or label name. Choose **Filter
by label** to include nodes with any of the selected labels. The text query
narrows those results further.

Use the arrow keys and Enter, select a result, or use **◎** beside a node
or connection to centre the canvas on that node. Press Escape to clear a
search. **Fit View** brings the diagram back into view and resumes automatic
fitting. Searching and navigating leave your graph and undo history unchanged.

During a drag, nearby nodes move aside temporarily. Drag past them to see
them return. Releasing the dragged node applies the usual card spacing.

## Node details

Select a node to open its properties. Double-click its title for a quick rename.
Add a description and up to 20 ordered points. Expand individual nodes or use
the canvas controls to show or hide details across the graph. Expansion is
temporary and does not change the saved graph.

Create coloured labels with a preset or custom colour. Node labels belong to
one graph and are separate from workspace labels. Editing a label updates every
node using it. Deleting it removes all assignments in that graph. Undo restores
them. Use Save to persist edits. If an older tab reports an incompatible graph
format, reload it before editing again.

## Connections

Drag between node handles, or open node details and choose **Add connection**.
Search for the destination and optionally enter a name of up to 80 characters.
The picker excludes the source and nodes already connected in either direction.

Select an edge on the canvas or in a node's incoming or outgoing list to rename,
reverse or delete it. Clear the name to keep an unlabelled arrow. Undo and redo
work with connection edits. Save the graph to persist them. An older tab may
need a reload before editing a graph with named edges.

## Quick start

With Docker Desktop running:

```sh
docker compose up --build
```

Open http://localhost:3001. Compose starts Postgres, applies migrations, and
starts Graphwise after the database is ready. The app runs as a non-root user.
Graph access requires GitHub sign-in. Configure `AUTH_BASE_URL` (the managed
Auth URL), `APP_ORIGIN` (the exact browser origin), and `AUTH_COOKIE_SECRET`
(32+ random characters) in the process environment. Without auth configuration,
health remains available but graph access fails closed. Use the isolated
[account test stack](docs/accounts.md#tests) for local browser testing.

For hot reload, testing, and configuration, see [Development](docs/development.md).
For pipeline behavior and publishing, see [CI/CD](docs/ci-cd.md).
For free hosting and automatic releases, see [Deployment](docs/deployment.md).
The original [Managed Auth proof](docs/auth-proof.md) is historical. Its Neon
branch and OAuth app have been retired.

Deployment uses repository variable `DEPLOY_ENABLED` and production-environment
variables `RENDER_SERVICE_ID` and `PRODUCTION_URL`. Its secrets are
`RENDER_API_KEY` and `DATABASE_URL`; see the deployment guide for where to store
them. None belong in committed environment files.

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
Automatic deployment targets Render and Neon. GitHub sign-in restricts graph
access to the owner. Sharing
controls, custom-label editing, legacy-data import, and real AI chat are future
milestones. See [AGENTS.md](AGENTS.md) for contribution rules.

The old app is retained in [legacy/](legacy/) with its [original README](legacy/README.md).
