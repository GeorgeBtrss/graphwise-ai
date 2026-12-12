import { describe, expect, it } from "vitest";
import { app, createApp } from "./app.js";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe("GET /health", () => {
  it("returns ok", async () => {
    const response = await app.request("/health");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "ok" });
  });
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
