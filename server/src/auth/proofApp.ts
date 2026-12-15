import { Hono } from "hono";
import {
  handleAuthProxyRequest,
  parseSessionData,
  processAuthMiddleware,
  resolveNeonAuthLogging,
} from "@neon/auth/server";
import {
  authProofCallbackSchema,
  authProofConfigSchema,
  authProofOrigin,
  authProofQuerySchema,
  authProofSignInSchema,
  authProofSignOutSchema,
  graphQuerySchema,
} from "@graphwise/shared";

// This factory is used only by the standalone proof process, never by createApp.
export function createAuthProofApp(input: {
  baseUrl: string;
  cookieSecret: string;
}) {
  const config = authProofConfigSchema.parse(input);
  const cookieConfig = {
    ...config,
    sessionDataTtl: 1,
    sameSite: "lax" as const,
    log: resolveNeonAuthLogging({ logLevel: "silent" }),
  };
  const app = new Hono();
  app.onError((_error, c) =>
    c.json({ error: "Authentication proof failed" }, 502),
  );
  app.use("*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    if (c.req.method === "POST" && c.req.header("Origin") !== authProofOrigin)
      return c.json({ error: "Origin not allowed" }, 403);
    await next();
  });
  app.get("/health", (c) => {
    if (!graphQuerySchema.safeParse(c.req.query()).success)
      return c.json({ error: "Invalid query" }, 400);
    return c.json({ status: "ok", mode: "auth-proof" });
  });

  app.all("/api/auth/*", async (c) => {
    if (!authProofQuerySchema.safeParse(c.req.query()).success)
      return c.json({ error: "Invalid query" }, 400);
    const path = c.req.path.slice("/api/auth/".length);
    if (c.req.method === "POST") {
      const body: unknown = await c.req.raw
        .clone()
        .json()
        .catch(() => null);
      const schema =
        path === "sign-in/social"
          ? authProofSignInSchema
          : authProofSignOutSchema;
      if (!["sign-in/social", "sign-out"].includes(path)) return c.notFound();
      if (!schema.safeParse(body).success)
        return c.json({ error: "Invalid request" }, 400);
    } else if (c.req.method !== "GET" || path !== "get-session")
      return c.notFound();
    return handleAuthProxyRequest({
      ...cookieConfig,
      request: c.req.raw,
      path,
    });
  });

  app.get("/api/proof/callback", async (c) => {
    if (!authProofCallbackSchema.safeParse(c.req.query()).success)
      return c.json({ error: "Invalid callback" }, 400);
    // The SDK performs the challenge/verifier exchange; the adapter only maps its result.
    const result = await processAuthMiddleware({
      ...cookieConfig,
      request: c.req.raw,
      pathname: c.req.path,
      skipRoutes: [],
      loginUrl: `${authProofOrigin}/auth-proof.html`,
    });
    for (const cookie of result.cookies ?? [])
      c.header("Set-Cookie", cookie, { append: true });
    if (
      result.action === "redirect_oauth" ||
      result.action === "redirect_login"
    )
      return c.redirect(result.redirectUrl.toString(), 302);
    return c.redirect("/auth-proof.html", 302);
  });

  app.get("/api/proof/private", async (c) => {
    if (!graphQuerySchema.safeParse(c.req.query()).success)
      return c.json({ error: "Invalid query" }, 400);
    // Always ask managed Auth here, so cached session data cannot mask sign-out/revocation.
    const url = new URL(
      "/api/auth/get-session?disableCookieCache=true",
      authProofOrigin,
    );
    const response = await handleAuthProxyRequest({
      ...cookieConfig,
      request: new Request(url, { headers: c.req.raw.headers }),
      path: "get-session",
    });
    for (const cookie of response.headers.getSetCookie())
      c.header("Set-Cookie", cookie, { append: true });
    if (response.status === 401 || response.status === 403)
      return c.json({ error: "Unauthorized" }, 401);
    if (!response.ok)
      return c.json({ error: "Session verification unavailable" }, 502);
    const session = parseSessionData(await response.json(), cookieConfig.log);
    const expiresAt = session.session
      ? new Date(session.session.expiresAt).getTime()
      : NaN;
    if (
      !session.user ||
      !session.session ||
      !Number.isFinite(expiresAt) ||
      expiresAt <= Date.now()
    )
      return c.json({ error: "Unauthorized" }, 401);
    return c.json({ user: { id: session.user.id, name: session.user.name } });
  });
  return app;
}
