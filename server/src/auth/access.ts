import type { Account } from "@graphwise/shared";
import type { Hono } from "hono";

export type AuthEnv = { Variables: { account: Account } };
export type AuthAccess = {
  routes: Hono;
  resolve: (
    request: Request,
  ) => Promise<{ account: Account | null; cookies: string[] }>;
};
export class AuthenticationUnavailableError extends Error {
  constructor() {
    super("Session verification unavailable");
  }
}
