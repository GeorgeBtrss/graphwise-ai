import type { GraphSaveContent } from "@graphwise/shared";
import { desc, eq } from "drizzle-orm";
import type { createDb } from "../db/client.js";
import { graphs } from "../db/schema.js";

export function createGraphRepository(db: ReturnType<typeof createDb>) {
  return {
    list: () =>
      db
        .select({
          id: graphs.id,
          name: graphs.name,
          createdAt: graphs.createdAt,
          updatedAt: graphs.updatedAt,
        })
        .from(graphs)
        .orderBy(desc(graphs.updatedAt), graphs.id),
    async find(id: string) {
      const [graph] = await db.select().from(graphs).where(eq(graphs.id, id));
      return graph;
    },
    async create(content: GraphSaveContent) {
      const [graph] = await db.insert(graphs).values(content).returning();
      if (!graph) throw new Error("Graph insert returned no record");
      return graph;
    },
    async update(id: string, content: GraphSaveContent) {
      // Only editor content is writable; ownership, sharing, and labels survive saves.
      const [graph] = await db
        .update(graphs)
        .set({ ...content, updatedAt: new Date() })
        .where(eq(graphs.id, id))
        .returning();
      return graph;
    },
  };
}
export type GraphRepository = ReturnType<typeof createGraphRepository>;
