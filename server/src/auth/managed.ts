import { Hono } from "hono";
import {
  handleAuthProxyRequest,
  parseSessionData,
  processAuthMiddleware,
  resolveNeonAuthLogging,
} from "@neon/auth/server";
import {
  authCallbackSchema,
  authConfigSchema,
  authQuerySchema,
  authSignInSchema,
  graphQuerySchema,
} from "@graphwise/shared";
import { AuthenticationUnavailableError, type AuthAccess } from "./access.js";
import type { createAccountService } from "../services/accounts.js";

export function createManagedAuth(
  input: { baseUrl: string; origin: string; cookieSecret: string },
  accounts: ReturnType<typeof createAccountService>,
): AuthAccess {
  const { origin, ...config } = authConfigSchema.parse(input);
  const options = {
    ...config,
    sessionDataTtl: 1,
    sameSite: "lax" as const,
    log: resolveNeonAuthLogging({ logLevel: "silent" }),
  };
  const routes = new Hono();
  const signIn = authSignInSchema(origin);
  const resolve: AuthAccess["resolve"] = async (request) => {
    try {
      const response = await handleAuthProxyRequest({
        ...options,
        path: "get-session",
        request: new Request(
          `${origin}/api/auth/get-session?disableCookieCache=true`,
          { headers: request.headers },
        ),
      });
      const cookies = response.headers.getSetCookie();
      if (response.status === 401 || response.status === 403)
        return { account: null, cookies };
      if (!response.ok) throw new AuthenticationUnavailableError();
      const data = parseSessionData(await response.json(), options.log);
      const expires = data.session
        ? new Date(data.session.expiresAt).getTime()
        : NaN;
      if (
        !data.user ||
        !data.session ||
        data.session.userId !== data.user.id ||
        !Number.isFinite(expires) ||
        expires <= Date.now()
      )
        return { account: null, cookies };
      return {
        account: {
          id: await accounts.resolve(data.user.id),
          name: data.user.name,
        },
        cookies,
      };
    } catch {
      throw new AuthenticationUnavailableError();
    }
  };
  routes.use("/api/auth/*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    if (c.req.method === "POST" && c.req.header("Origin") !== origin)
      return c.json({ error: "Origin not allowed" }, 403);
    await next();
  });
  routes.get("/api/auth/session", async (c) => {
    if (!graphQuerySchema.safeParse(c.req.query()).success)
      return c.json({ error: "Invalid query" }, 400);
    const result = await resolve(c.req.raw);
    for (const cookie of result.cookies)
      c.header("Set-Cookie", cookie, { append: true });
    return c.json({ account: result.account });
  });
  routes.get("/api/auth/callback", async (c) => {
    if (!authCallbackSchema.safeParse(c.req.query()).success)
      return c.json({ error: "Invalid callback" }, 400);
    const result = await processAuthMiddleware({
      ...options,
      request: c.req.raw,
      pathname: c.req.path,
      skipRoutes: [],
      loginUrl: `${origin}/`,
    });
    for (const cookie of result.cookies ?? [])
      c.header("Set-Cookie", cookie, { append: true });
    if (
      result.action === "redirect_oauth" ||
      result.action === "redirect_login"
    )
      return c.redirect(result.redirectUrl.toString(), 302);
    return c.redirect("/", 302);
  });
  routes.all("/api/auth/*", async (c) => {
    if (!authQuerySchema.safeParse(c.req.query()).success)
      return c.json({ error: "Invalid query" }, 400);
    const path = c.req.path.slice("/api/auth/".length);
    if (
      c.req.method === "POST" &&
      ["sign-in/social", "sign-out"].includes(path)
    ) {
      const body: unknown = await c.req.raw
        .clone()
        .json()
        .catch(() => null);
      if (
        !(path === "sign-in/social" ? signIn : graphQuerySchema).safeParse(body)
          .success
      )
        return c.json({ error: "Invalid request" }, 400);
    } else if (c.req.method !== "GET" || path !== "get-session")
      return c.notFound();
    return handleAuthProxyRequest({ ...options, request: c.req.raw, path });
  });
  return { routes, resolve };
}
