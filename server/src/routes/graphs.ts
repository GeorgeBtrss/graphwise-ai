import {
  graphIdSchema,
  graphCreateSchema,
  graphNameSchema,
  graphQuerySchema,
  graphSaveContentSchema,
} from "@graphwise/shared";
import { Hono, type HonoRequest } from "hono";
import { HTTPException } from "hono/http-exception";
import { bodyLimit } from "hono/body-limit";
import type { AuthEnv } from "../auth/access.js";
import type { GraphService } from "../services/graphs.js";

function graphId(req: HonoRequest) {
  const id = graphIdSchema.safeParse(req.param("id"));
  if (!id.success)
    throw new HTTPException(400, { message: "Invalid graph ID" });
  return id.data;
}

async function graphName(req: HonoRequest) {
  const result = graphNameSchema.safeParse(
    await req.json<unknown>().catch(() => null),
  );
  if (!result.success)
    throw new HTTPException(400, {
      message: "Provide only a graph name (1–120 characters)",
    });
  return result.data.name;
}

export function createGraphRoute(service: GraphService) {
  const route = new Hono<AuthEnv>();
  route.use(
    "/api/graphs*",
    bodyLimit({
      maxSize: 16 * 1024 * 1024,
      onError: (c) => c.json({ error: "Graph exceeds 16 MiB" }, 413),
    }),
  );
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
    return c.json(await service.get(c.get("account").id, graphId(c.req)));
  });
  route.patch("/api/graphs/:id", async (c) => {
    return c.json(
      await service.rename(
        c.get("account").id,
        graphId(c.req),
        await graphName(c.req),
      ),
    );
  });
  route.post("/api/graphs/:id/duplicate", async (c) => {
    const copy = await service.duplicate(
      c.get("account").id,
      graphId(c.req),
      await graphName(c.req),
    );
    c.header("Location", `/api/graphs/${copy.id}`);
    return c.json(copy, 201);
  });
  route.delete("/api/graphs/:id", async (c) => {
    if (await c.req.text())
      throw new HTTPException(400, { message: "Delete takes no body" });
    await service.remove(c.get("account").id, graphId(c.req));
    return c.body(null, 204);
  });
  route.post("/api/graphs", async (c) => {
    const body: unknown = await c.req.json().catch(() => {
      throw new HTTPException(400, { message: "Request body must be JSON" });
    });
    const parsed = graphCreateSchema.safeParse(body);
    if (!parsed.success)
      throw new HTTPException(400, { message: "Invalid graph content" });
    const graph = await service.create(c.get("account").id, parsed.data);
    c.header("Location", `/api/graphs/${graph.id}`);
    return c.json(graph, 201);
  });
  route.put("/api/graphs/:id", async (c) => {
    const id = graphId(c.req);
    const body: unknown = await c.req.json().catch(() => {
      throw new HTTPException(400, { message: "Request body must be JSON" });
    });
    const parsed = graphSaveContentSchema.safeParse(body);
    if (!parsed.success)
      throw new HTTPException(400, { message: "Invalid graph content" });
    return c.json(await service.update(c.get("account").id, id, parsed.data));
  });
  return route;
}
