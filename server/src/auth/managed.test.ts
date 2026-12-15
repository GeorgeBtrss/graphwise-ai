import { afterEach, expect, it, vi } from "vitest";
import { createManagedAuth } from "./managed.js";
import { createApp } from "../app.js";

const config = {
  baseUrl: "https://auth.example.invalid/auth",
  origin: "http://localhost:5173",
  cookieSecret: "test-secret-at-least-32-characters-long",
};
afterEach(() => vi.unstubAllGlobals());

it("rejects expired and inconsistent verified session records", async () => {
  const resolve = vi.fn();
  const auth = createManagedAuth(config, { resolve });
  for (const [userId, expiresAt] of [
    ["a", "2000-01-01T00:00:00Z"],
    ["b", "2099-01-01T00:00:00Z"],
  ]) {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          user: { id: "a", name: "A" },
          session: { id: "session", token: "fixture", userId, expiresAt },
        }),
      ),
    );
    const result = await auth.resolve(
      new Request("http://localhost:5173/api/graphs"),
    );
    expect(result.account).toBeNull();
  }
  expect(resolve).not.toHaveBeenCalled();
});

it("fails closed without configuration and denies anonymous or forged sessions", async () => {
  expect((await createApp().request("/api/graphs")).status).toBe(503);
  const resolve = vi.fn(async () => "00000000-0000-4000-8000-000000000001");
  const auth = createManagedAuth(config, { resolve });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(null)),
  );
  const app = createApp(undefined, undefined, auth, config.origin);
  const session = await app.request("/api/auth/session");
  expect(session.status).toBe(200);
  expect(session.headers.get("cache-control")).toBe("no-store");
  expect(
    (
      await app.request("/api/graphs", {
        headers: { Cookie: "__Secure-neon-auth.session_token=forged" },
      })
    ).status,
  ).toBe(401);
  expect(resolve).not.toHaveBeenCalled();
});

it("requires origin and validates auth bodies and callback destinations before proxying", async () => {
  const auth = createManagedAuth(config, { resolve: vi.fn() });
  const upstream = vi.fn();
  vi.stubGlobal("fetch", upstream);
  expect(
    (
      await auth.routes.request("/api/auth/sign-out", {
        method: "POST",
        body: "{}",
      })
    ).status,
  ).toBe(403);
  expect(
    (
      await auth.routes.request("/api/auth/sign-in/social", {
        method: "POST",
        headers: { Origin: config.origin },
        body: JSON.stringify({
          provider: "github",
          callbackURL: "https://evil.invalid",
        }),
      })
    ).status,
  ).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});

it("returns 503 when session verification fails and does not create an account", async () => {
  const resolve = vi.fn();
  const auth = createManagedAuth(config, { resolve });
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () => new Response("private upstream details", { status: 500 }),
    ),
  );
  const response = await createApp(
    undefined,
    undefined,
    auth,
    config.origin,
  ).request("/api/graphs");
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("private upstream details");
  expect(resolve).not.toHaveBeenCalled();
});
