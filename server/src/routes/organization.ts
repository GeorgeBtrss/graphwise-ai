import { Hono, type HonoRequest } from "hono";
import { HTTPException } from "hono/http-exception";
import {
  folderInput,
  labelInput,
  organizationPatch,
  graphQuerySchema,
  graphIdSchema,
} from "@graphwise/shared";
import type { AuthEnv } from "../auth/access.js";
import type { OrganizationService } from "../services/organization.js";

function id(req: HonoRequest) {
  const result = graphIdSchema.safeParse(req.param("id"));
  if (!result.success) throw new HTTPException(400, { message: "Invalid ID" });
  return result.data;
}
async function body<T>(
  req: HonoRequest,
  schema: {
    safeParse: (
      value: unknown,
    ) => { success: true; data: T } | { success: false };
  },
) {
  const parsed = schema.safeParse(await req.json<unknown>().catch(() => null));
  if (!parsed.success)
    throw new HTTPException(400, { message: "Invalid workspace details" });
  return parsed.data;
}

export function organizationRoutes(service: OrganizationService) {
  const route = new Hono<AuthEnv>();
  for (const resource of ["folders", "labels"] as const) {
    const path = "/api/" + resource;
    route.use(path + "*", async (c, next) => {
      if (!graphQuerySchema.safeParse(c.req.query()).success)
        throw new HTTPException(400, { message: "Invalid query" });
      await next();
    });
    route.get(path, async (c) =>
      c.json(await service[resource](c.get("account").id)),
    );
    route.on(["POST", "PATCH"], [path, path + "/:id"], async (c) => {
      const create = c.req.method === "POST";
      if (create === Boolean(c.req.param("id"))) return c.notFound();
      const target = create ? undefined : id(c.req);
      const owner = c.get("account").id;
      const row =
        resource === "folders"
          ? await service.saveFolder(
              owner,
              await body(c.req, folderInput),
              target,
            )
          : await service.saveLabel(
              owner,
              await body(c.req, labelInput),
              target,
            );
      return c.json(row, create ? 201 : 200);
    });
    route.delete(path + "/:id", async (c) => {
      if (await c.req.text())
        throw new HTTPException(400, { message: "Delete takes no body" });
      const remove =
        resource === "folders" ? service.deleteFolder : service.deleteLabel;
      await remove(c.get("account").id, id(c.req));
      return c.body(null, 204);
    });
  }
  route.patch("/api/graphs/:id/organization", async (c) => {
    if (!graphQuerySchema.safeParse(c.req.query()).success)
      throw new HTTPException(400, { message: "Invalid query" });
    await service.organize(
      c.get("account").id,
      id(c.req),
      await body(c.req, organizationPatch),
    );
    return c.body(null, 204);
  });
  return route;
}
