import type { ErrorHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import { GraphNotFoundError } from "../services/graphs.js";
import { AuthenticationUnavailableError } from "../auth/access.js";

export const errorHandler: ErrorHandler = (error, c) => {
  if (error instanceof AuthenticationUnavailableError)
    return c.json({ error: error.message }, 503);
  if (error instanceof GraphNotFoundError)
    return c.json({ error: error.message }, 404);
  if (error instanceof HTTPException) {
    return c.json({ error: error.message }, error.status);
  }

  console.error(error);
  return c.json({ error: "Internal server error" }, 500);
};
