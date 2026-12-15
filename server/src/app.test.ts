import { describe, expect, it } from "vitest";
import { app, createApp } from "./app.js";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe("GET /health", () => {
  it("returns ok", async () => {
    const response = await app.request("/health");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "ok" });
  });
});

it("revalidates HTML and reserves immutable caching for fingerprinted bundles", async () => {
  const root = await mkdtemp(join(tmpdir(), "graphwise-cache-"));
  try {
    await mkdir(join(root, "assets"));
    const production = createApp(undefined, root);
    const immutable = "public, max-age=31536000, immutable";
    const policies = {
      "/index.html": "no-cache",
      "/": "no-cache",
      "/assets/plain.js": "no-cache",
      "/assets/app-A9_b2x-Y.js": immutable,
      "/assets/app-12345678.css": immutable,
    };
    for (const [path, policy] of Object.entries(policies)) {
      if (path !== "/") await writeFile(join(root, path), "test");
      const response = await production.request(path);
      await response.text();
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control"), path).toBe(policy);
    }
    const missing = await production.request("/assets/missing-12345678.js");
    expect(missing.status).toBe(404);
    expect(missing.headers.get("cache-control") ?? "").not.toContain(
      "immutable",
    );
    for (const path of ["/api/graphs", "/api/auth/session"]) {
      const response = await production.request(path);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  } finally {
    await rm(root, { recursive: true });
  }
});

it("serves the frontend and keeps unknown API and asset requests as 404s", async () => {
  const root = await mkdtemp(join(tmpdir(), "graphwise-static-"));
  try {
    await writeFile(join(root, "index.html"), "<html>Graphwise</html>");
    const production = createApp(undefined, root);
    const response = await production.request("/");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toContain("Graphwise");
    expect((await production.request("/api/missing")).status).toBe(404);
    expect((await production.request("/assets/missing.js")).status).toBe(404);
    expect((await production.request("/health")).status).toBe(200);
  } finally {
    await rm(root, { recursive: true });
  }
});
