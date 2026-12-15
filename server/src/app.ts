import { Hono } from "hono";
import { serveStatic } from "@hono/node-server/serve-static";
import { errorHandler } from "./middleware/error.js";
import { chatRoute } from "./routes/chat.js";
import { healthRoute } from "./routes/health.js";
import { createGraphRoute } from "./routes/graphs.js";
import type { GraphService } from "./services/graphs.js";
import type { AuthAccess, AuthEnv } from "./auth/access.js";

export function createApp(
  graphService?: GraphService,
  staticRoot?: string,
  auth?: AuthAccess,
  origin?: string,
) {
  const app = new Hono<AuthEnv>();
  app.onError(errorHandler);
  app.route("/", healthRoute);
  if (auth) app.route("/", auth.routes);
  app.use("/api/*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    if (c.req.path.startsWith("/api/auth/"))
      return c.json({ error: "Authentication unavailable" }, 503);
    if (!c.req.path.startsWith("/api/graphs") && c.req.path !== "/api/chat")
      return next();
    if (!auth) return c.json({ error: "Authentication unavailable" }, 503);
    if (
      ["POST", "PUT", "PATCH", "DELETE"].includes(c.req.method) &&
      (!origin || c.req.header("Origin") !== origin)
    )
      return c.json({ error: "Origin not allowed" }, 403);
    const result = await auth.resolve(c.req.raw);
    for (const cookie of result.cookies)
      c.header("Set-Cookie", cookie, { append: true });
    if (!result.account) return c.json({ error: "Unauthorized" }, 401);
    c.set("account", result.account);
    await next();
  });
  app.route("/", chatRoute);
  if (graphService) app.route("/", createGraphRoute(graphService));
  if (staticRoot) {
    // Missing API routes must stay 404 instead of returning the frontend shell.
    app.all("/api/*", (c) => c.json({ error: "Not found" }, 404));
    app.use("/*", serveStatic({ root: staticRoot }));
  }
  return app;
}
export const app = createApp();
