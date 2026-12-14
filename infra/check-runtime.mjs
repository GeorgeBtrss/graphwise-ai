import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import process from "node:process";

const root = resolve(process.argv[2]);
const packages = await readdir(join(root, "node_modules/.pnpm"));
// Optional auth peers can otherwise pull workspace development tools into deploy.
const forbidden = packages.filter((name) =>
  /^(?:@esbuild\+|@esbuild-kit\+|esbuild@|drizzle-kit@|vitest@|vite@|tsx@|typescript@)/.test(
    name,
  ),
);
assert.deepEqual(
  forbidden,
  [],
  "Development tools must not ship in the runtime",
);

// These imports cover the auth SDK, ORM and migration dependencies without starting
// a server or connecting to a database. They run from the deployed dependency tree.
await import(pathToFileURL(join(root, "dist/auth/managed.js")).href);
await import(pathToFileURL(join(root, "dist/repositories/graphs.js")).href);
await import(pathToFileURL(join(root, "dist/db/client.js")).href);
