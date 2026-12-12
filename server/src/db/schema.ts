import type { GraphSaveContent } from "@graphwise/shared";
import { sql } from "drizzle-orm";
import {
  check,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const graphs = pgTable(
  "graphs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    version: integer("version").default(1).notNull(),
    nodes: jsonb("nodes").$type<GraphSaveContent["nodes"]>().notNull(),
    edges: jsonb("edges").$type<GraphSaveContent["edges"]>().notNull(),
    // These fields get shared validation contracts when their features return.
    labels: jsonb("labels").$type<unknown[]>().default([]).notNull(),
    collaborators: jsonb("collaborators")
      .$type<unknown[]>()
      .default([])
      .notNull(),
    // Foreign keys follow when users and folders have their own tables.
    ownerId: uuid("owner_id"),
    folderId: uuid("folder_id"),
    shareSlug: text("share_slug").unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    // The save service must explicitly advance this on each update.
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check("graphs_name_not_blank", sql`${table.name} ~ '[^[:space:]]'`),
    check("graphs_version_positive", sql`${table.version} > 0`),
    check("graphs_nodes_array", sql`jsonb_typeof(${table.nodes}) = 'array'`),
    check("graphs_edges_array", sql`jsonb_typeof(${table.edges}) = 'array'`),
    check("graphs_labels_array", sql`jsonb_typeof(${table.labels}) = 'array'`),
    check(
      "graphs_collaborators_array",
      sql`jsonb_typeof(${table.collaborators}) = 'array'`,
    ),
  ],
);
