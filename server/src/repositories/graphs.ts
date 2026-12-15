import type { GraphSaveContent, GraphCreateContent } from "@graphwise/shared";
import { and, desc, eq, sql } from "drizzle-orm";
import type { createDb } from "../db/client.js";
import { graphs } from "../db/schema.js";

export function createGraphRepository(db: ReturnType<typeof createDb>) {
  return {
    list: (ownerId: string) =>
      db
        .select({
          id: graphs.id,
          name: graphs.name,
          folderId: graphs.folderId,
          isFavorite: graphs.isFavorite,
          pinnedAt: graphs.pinnedAt,
          labelIds: sql<
            string[]
          >`coalesce((select json_agg(a.label_id order by a.label_id) from graph_workspace_labels a where a.graph_id=graphs.id and a.owner_id=graphs.owner_id), '[]'::json)`,
          nodeCount: sql<number>`jsonb_array_length(${graphs.nodes})`,
          edgeCount: sql<number>`jsonb_array_length(${graphs.edges})`,
          createdAt: graphs.createdAt,
          updatedAt: graphs.updatedAt,
        })
        .from(graphs)
        .where(eq(graphs.ownerId, ownerId))
        .orderBy(desc(graphs.updatedAt), graphs.id),
    async find(ownerId: string, id: string) {
      const [graph] = await db
        .select()
        .from(graphs)
        .where(and(eq(graphs.id, id), eq(graphs.ownerId, ownerId)));
      return graph;
    },
    async create(ownerId: string, content: GraphCreateContent) {
      const [graph] = await db
        .insert(graphs)
        .values({ ...content, ownerId })
        .returning();
      if (!graph) throw new Error("Graph insert returned no record");
      return graph;
    },
    async rename(ownerId: string, id: string, name: string) {
      const [row] = await db
        .update(graphs)
        .set({ name, updatedAt: new Date() })
        .where(and(eq(graphs.id, id), eq(graphs.ownerId, ownerId)))
        .returning({ id: graphs.id });
      return row;
    },
    async duplicate(ownerId: string, id: string, name: string) {
      // Copy a single saved snapshot. Sharing, folder and identity use fresh defaults.
      const [row] = await db.execute<{ id: string }>(sql`
        INSERT INTO graphs (owner_id, name, version, nodes, edges, labels)
        SELECT owner_id, ${name}, version, nodes, edges, labels
        FROM graphs WHERE id = ${id} AND owner_id = ${ownerId}
        RETURNING id
      `);
      return row;
    },
    async remove(ownerId: string, id: string) {
      const [row] = await db
        .delete(graphs)
        .where(and(eq(graphs.id, id), eq(graphs.ownerId, ownerId)))
        .returning({ id: graphs.id });
      return row;
    },
    async update(ownerId: string, id: string, content: GraphSaveContent) {
      // Only editor content is writable; ownership, sharing, and labels survive saves.
      const [graph] = await db
        .update(graphs)
        .set({ ...content, updatedAt: new Date() })
        .where(and(eq(graphs.id, id), eq(graphs.ownerId, ownerId)))
        .returning();
      return graph;
    },
  };
}
export type GraphRepository = ReturnType<typeof createGraphRepository>;
