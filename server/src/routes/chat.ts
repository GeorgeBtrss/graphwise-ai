import { chatRequestSchema, graphQuerySchema } from "@graphwise/shared";
import { Hono } from "hono";
import { createChatReply } from "../services/chat.js";

export const chatRoute = new Hono();

chatRoute.post("/api/chat", async (c) => {
  if (!graphQuerySchema.safeParse(c.req.query()).success)
    return c.json({ error: "Invalid query" }, 400);
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Request body must be JSON" }, 400);
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid request" }, 400);
  }

  return c.json(createChatReply(parsed.data));
});
