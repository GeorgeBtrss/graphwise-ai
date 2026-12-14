import {
  graphIdSchema,
  graphQuerySchema,
  graphSaveContentSchema,
} from "@graphwise/shared";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AuthEnv } from "../auth/access.js";
import type { GraphService } from "../services/graphs.js";

export function createGraphRoute(service: GraphService) {
  const route = new Hono<AuthEnv>();
  route.use("/api/graphs*", async (c, next) => {
    if (!graphQuerySchema.safeParse(c.req.query()).success) {
      throw new HTTPException(400, { message: "Invalid query" });
    }
    await next();
  });
  route.get("/api/graphs", async (c) =>
    c.json(await service.list(c.get("account").id)),
  );
  route.get("/api/graphs/:id", async (c) => {
    const id = graphIdSchema.safeParse(c.req.param("id"));
    if (!id.success)
      throw new HTTPException(400, { message: "Invalid graph ID" });
    return c.json(await service.get(c.get("account").id, id.data));
  });
  route.post("/api/graphs", async (c) => {
    const body: unknown = await c.req.json().catch(() => {
      throw new HTTPException(400, { message: "Request body must be JSON" });
    });
    const parsed = graphSaveContentSchema.safeParse(body);
    if (!parsed.success)
      throw new HTTPException(400, { message: "Invalid graph content" });
    const graph = await service.create(c.get("account").id, parsed.data);
    c.header("Location", `/api/graphs/${graph.id}`);
    return c.json(graph, 201);
  });
  route.put("/api/graphs/:id", async (c) => {
    const id = graphIdSchema.safeParse(c.req.param("id"));
    if (!id.success)
      throw new HTTPException(400, { message: "Invalid graph ID" });
    const body: unknown = await c.req.json().catch(() => {
      throw new HTTPException(400, { message: "Request body must be JSON" });
    });
    const parsed = graphSaveContentSchema.safeParse(body);
    if (!parsed.success)
      throw new HTTPException(400, { message: "Invalid graph content" });
    return c.json(
      await service.update(c.get("account").id, id.data, parsed.data),
    );
  });
  return route;
}
