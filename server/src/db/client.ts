import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

/**
 * The connection opens lazily; health checks can run before Postgres is ready.
 */
export function createDb(databaseUrl: string) {
  const client = postgres(databaseUrl, { max: 1 });
  return drizzle(client);
}
