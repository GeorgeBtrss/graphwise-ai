import { eq } from "drizzle-orm";
import type { createDb } from "../db/client.js";
import { appUsers } from "../db/schema.js";

export function createAccountRepository(db: ReturnType<typeof createDb>) {
  return {
    async ensure(authUserId: string) {
      // Concurrent first requests must resolve to the same application account.
      await db.insert(appUsers).values({ authUserId }).onConflictDoNothing();
      const [account] = await db
        .select()
        .from(appUsers)
        .where(eq(appUsers.authUserId, authUserId));
      if (!account) throw new Error("Account unavailable");
      return account.id;
    },
  };
}
