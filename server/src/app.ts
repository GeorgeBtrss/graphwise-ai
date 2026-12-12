import { Hono } from "hono";
import { errorHandler } from "./middleware/error.js";
import { chatRoute } from "./routes/chat.js";
import { healthRoute } from "./routes/health.js";
import { createGraphRoute } from "./routes/graphs.js";
import type { GraphService } from "./services/graphs.js";

export function createApp(graphService?: GraphService) {
  const app = new Hono();
  app.onError(errorHandler);
  app.route("/", healthRoute);
  app.route("/", chatRoute);
  if (graphService) app.route("/", createGraphRoute(graphService));
  return app;
}
export const app = createApp();
