import { Hono } from "hono";
import { serveStatic } from "@hono/node-server/serve-static";
import { errorHandler } from "./middleware/error.js";
import { chatRoute } from "./routes/chat.js";
import { healthRoute } from "./routes/health.js";
import { createGraphRoute } from "./routes/graphs.js";
import type { GraphService } from "./services/graphs.js";

export function createApp(graphService?: GraphService, staticRoot?: string) {
  const app = new Hono();
  app.onError(errorHandler);
  app.route("/", healthRoute);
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
