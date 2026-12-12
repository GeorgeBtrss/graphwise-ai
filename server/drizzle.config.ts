import { defineConfig } from "drizzle-kit";

// Matches the local database in docker-compose.yml. Override with DATABASE_URL
// when the password or host is different. localhost is for tools on your
// machine; the server container uses the hostname `postgres` instead.
const databaseUrl =
  process.env.DATABASE_URL ??
  "postgres://graphwise:graphwise@localhost:5432/graphwise";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrl,
  },
});
