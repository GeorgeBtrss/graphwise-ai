import { serve } from "@hono/node-server";
import { createOrganizationRepository } from "./repositories/organization.js";
import { createOrganizationService } from "./services/organization.js";
import { createApp } from "./app.js";
import { createDb } from "./db/client.js";
import { createGraphRepository } from "./repositories/graphs.js";
import { createGraphService } from "./services/graphs.js";
import { createAccountRepository } from "./repositories/accounts.js";
import { createAccountService } from "./services/accounts.js";
import { createManagedAuth } from "./auth/managed.js";

const db = createDb(
  process.env.DATABASE_URL ??
    "postgres://graphwise:graphwise@localhost:5432/graphwise",
);
const app = createApp(
  createGraphService(createGraphRepository(db)),
  process.env.NODE_ENV === "production" ? "./public" : undefined,
  process.env.AUTH_BASE_URL || process.env.AUTH_COOKIE_SECRET
    ? createManagedAuth(
        {
          baseUrl: process.env.AUTH_BASE_URL ?? "",
          origin: process.env.APP_ORIGIN ?? "",
          cookieSecret: process.env.AUTH_COOKIE_SECRET ?? "",
        },
        createAccountService(createAccountRepository(db)),
      )
    : undefined,
  process.env.APP_ORIGIN,
  createOrganizationService(createOrganizationRepository(db)),
);

const portValue = process.env.PORT ?? "3001";
const port = Number(portValue);

if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`PORT must be a positive integer, received ${portValue}`);
}

serve({ fetch: app.fetch, port }, () => {
  console.log(`API listening on http://localhost:${port}`);
});
