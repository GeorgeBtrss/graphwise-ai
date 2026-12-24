import type { GraphSaveContent, GraphCreateContent } from "@graphwise/shared";
import { and, desc, eq, lte, sql } from "drizzle-orm";
import type { createDb } from "../db/client.js";
import { graphs } from "../db/schema.js";

export function writableVersion(content: GraphSaveContent) {
  return content.nodeLabels === undefined
    ? 1
    : content.supportsEdgeLabels
      ? 3
      : 2;
}

function editorColumns(input: GraphCreateContent) {
  const { nodeLabels, name, nodes, edges, folderId } = input;
  const content = { name, nodes, edges, ...(folderId ? { folderId } : {}) };
  const enhanced =
    nodeLabels !== undefined ||
    content.nodes.some(
      ({ data }) =>
        data.description !== undefined || data.details !== undefined,
    );
  return {
    ...content,
    version: edges.some((edge) => edge.label) ? 3 : enhanced ? 2 : 1,
    labels: nodeLabels?.map((label) => ({ ...label, kind: "node" })),
  };
}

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
        .values({ ...editorColumns(content), ownerId })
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
      const { labels, ...columns } = editorColumns(content);
      // Preserve opaque legacy label entries. The format guard and write must be atomic.
      const [graph] = await db
        .update(graphs)
        .set({
          ...columns,
          updatedAt: new Date(),
          labels:
            labels === undefined
              ? undefined
              : sql`coalesce((select jsonb_agg(item) from jsonb_array_elements(${graphs.labels}) item where item->>'kind' is distinct from 'node'), '[]'::jsonb) || ${JSON.stringify(labels)}::jsonb`,
        })
        .where(
          and(
            eq(graphs.id, id),
            eq(graphs.ownerId, ownerId),
            lte(graphs.version, writableVersion(content)),
          ),
        )
        .returning();
      return graph;
    },
  };
}
export type GraphRepository = ReturnType<typeof createGraphRepository>;
