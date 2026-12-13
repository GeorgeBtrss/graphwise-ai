import { afterEach, describe, expect, it, vi } from "vitest";
import { authProofBaseUrl, authProofOrigin } from "@graphwise/shared";
import { createAuthProofApp } from "./proofApp.js";
import { createApp } from "../app.js";
import {
  NEON_AUTH_SESSION_DATA_COOKIE_NAME,
  parseSetCookies,
  validateSessionData,
} from "@neon/auth/server";

const config = {
  baseUrl: authProofBaseUrl,
  cookieSecret: "proof-test-secret-at-least-32-characters",
};
const app = createAuthProofApp(config);
const session = {
  user: {
    id: "proof-user",
    name: "Proof user",
    email: "proof@example.invalid",
    emailVerified: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  session: {
    id: "proof-session",
    userId: "proof-user",
    token: "fixture-token",
    expiresAt: new Date(Date.now() + 3600000).toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
};

afterEach(() => vi.unstubAllGlobals());

describe("isolated managed Auth proof", () => {
  it("uses the SDK to sign session cookies and finalize the OAuth verifier callback", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockImplementation(async () =>
        Response.json(session, {
          headers: {
            "Set-Cookie":
              "__Secure-neon-auth.session_token=fixture-token; Path=/; HttpOnly; Secure",
          },
        }),
      ),
    );
    const response = await app.request(
      `${authProofOrigin}/api/proof/callback?neon_auth_session_verifier=fixture-verifier`,
      {
        headers: {
          Cookie: "__Secure-neon-auth.session_challenge=fixture-challenge",
        },
      },
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      `${authProofOrigin}/api/proof/callback`,
    );
    const cookies = response.headers
      .getSetCookie()
      .flatMap((cookie) => parseSetCookies(cookie));
    const cached = cookies.find(
      (cookie) => cookie.name === NEON_AUTH_SESSION_DATA_COOKIE_NAME,
    );
    expect(cached?.httpOnly).toBe(true);
    expect(cached?.secure).toBe(true);
    expect(cached).toBeDefined();
    expect(
      (await validateSessionData(cached!.value, config.cookieSecret)).valid,
    ).toBe(true);
    expect(
      (
        await validateSessionData(
          cached!.value + "tampered",
          config.cookieSecret,
        )
      ).valid,
    ).toBe(false);
  });
  it("does not mount the proof in the normal app and rejects a different upstream", async () => {
    expect((await createApp().request("/api/proof/private")).status).toBe(404);
    expect(() =>
      createAuthProofApp({
        ...config,
        baseUrl: "https://production.invalid/auth",
      }),
    ).toThrow();
    expect(() =>
      createAuthProofApp({ ...config, cookieSecret: "short" }),
    ).toThrow();
  });

  it("rejects unauthenticated, forged, and expired sessions", async () => {
    const upstream = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => Response.json(null));
    vi.stubGlobal("fetch", upstream);
    expect((await app.request("/api/proof/private")).status).toBe(401);
    expect(
      (
        await app.request("/api/proof/private", {
          headers: {
            Cookie:
              "__Secure-neon-auth.session_token=forged; __Secure-neon-auth.local.session_data=forged",
          },
        })
      ).status,
    ).toBe(401);
    upstream.mockResolvedValueOnce(
      Response.json({
        ...session,
        session: { ...session.session, expiresAt: "2000-01-01T00:00:00.000Z" },
      }),
    );
    expect((await app.request("/api/proof/private")).status).toBe(401);
    expect(String(upstream.mock.calls[1]?.[0])).toContain(
      "disableCookieCache=true",
    );
    upstream.mockResolvedValueOnce(
      Response.json({
        ...session,
        session: { ...session.session, expiresAt: "invalid" },
      }),
    );
    expect((await app.request("/api/proof/private")).status).toBe(401);
    upstream.mockResolvedValueOnce(new Response(null, { status: 401 }));
    expect((await app.request("/api/proof/private")).status).toBe(401);
  });

  it("verifies upstream on every private request and never exposes session tokens", async () => {
    const upstream = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => Response.json(session));
    vi.stubGlobal("fetch", upstream);
    const response = await app.request("/api/proof/private", {
      headers: { Cookie: "__Secure-neon-auth.session_token=fixture-token" },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      user: { id: "proof-user", name: "Proof user" },
    });
    expect(response.headers.get("cache-control")).toBe("no-store");
    upstream.mockResolvedValueOnce(Response.json(null));
    expect(
      (
        await app.request("/api/proof/private", {
          headers: { Cookie: "__Secure-neon-auth.session_token=fixture-token" },
        })
      ).status,
    ).toBe(401);
    expect(upstream).toHaveBeenCalledTimes(2);
  });

  it("fails closed on upstream errors without echoing their bodies", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          new Response("sensitive-provider-detail", { status: 500 }),
        ),
    );
    const response = await app.request("/api/proof/private");
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("sensitive-provider-detail");
  });

  it("validates provider, callback, request bodies, queries, and POST origin before proxying", async () => {
    const upstream = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", upstream);
    const body = {
      provider: "github",
      callbackURL: `${authProofOrigin}/api/proof/callback`,
    };
    const post = (data: unknown, origin = authProofOrigin) => ({
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify(data),
    });
    expect(
      (
        await app.request(
          "/api/auth/sign-in/social",
          post(body, "https://evil.invalid"),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(
          "/api/auth/sign-in/social",
          post({ ...body, provider: "google" }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await app.request(
          "/api/auth/sign-in/social",
          post({ ...body, callbackURL: "https://evil.invalid" }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await app.request("/api/auth/sign-in/social", {
          ...post(body),
          body: "{",
        })
      ).status,
    ).toBe(400);
    expect((await app.request("/api/proof/private?ownerId=other")).status).toBe(
      400,
    );
    expect(
      (await app.request("/api/proof/callback?next=https://evil.invalid"))
        .status,
    ).toBe(400);
    expect(
      (await app.request("/api/auth/sign-up/email", post({}))).status,
    ).toBe(404);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("preserves multiple cookies and clears them on sign-out through the actual SDK proxy", async () => {
    const upstream = vi.fn<typeof fetch>().mockImplementation(async () => {
      const headers = new Headers({ "Content-Type": "application/json" });
      headers.append(
        "Set-Cookie",
        "__Secure-neon-auth.session_token=; Path=/; Max-Age=0; HttpOnly; Secure",
      );
      headers.append(
        "Set-Cookie",
        "__Secure-neon-auth.session_challenge=; Path=/; Max-Age=0; HttpOnly; Secure",
      );
      return new Response(JSON.stringify({ success: true }), { headers });
    });
    vi.stubGlobal("fetch", upstream);
    const response = await app.request("/api/auth/sign-out", {
      method: "POST",
      headers: { Origin: authProofOrigin, "Content-Type": "application/json" },
      body: "{}",
    });
    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie().length).toBeGreaterThanOrEqual(2);
    expect(response.headers.getSetCookie().join(";")).toContain("Max-Age=0");
  });
});
