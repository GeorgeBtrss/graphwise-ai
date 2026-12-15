import type { GraphSaveContent } from "@graphwise/shared";
import { sql } from "drizzle-orm";
import {
  check,
  boolean,
  foreignKey,
  primaryKey,
  unique,
  uniqueIndex,
  integer,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const appUsers = pgTable("app_users", {
  id: uuid("id").defaultRandom().primaryKey(),
  authUserId: text("auth_user_id").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

function workspaceFields() {
  return {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => appUsers.id),
    name: varchar("name", { length: 48 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  };
}
export const folders = pgTable("folders", workspaceFields(), (t) => [
  unique().on(t.ownerId, t.id),
  uniqueIndex("folders_owner_name").on(t.ownerId, sql`lower(${t.name})`),
  check("folder_name_present", sql`btrim(${t.name}) <> ''`),
]);
export const workspaceLabels = pgTable(
  "workspace_labels",
  {
    ...workspaceFields(),
    color: varchar("color", { length: 7 }).notNull(),
  },
  (t) => [
    unique().on(t.ownerId, t.id),
    uniqueIndex("workspace_labels_owner_name").on(
      t.ownerId,
      sql`lower(${t.name})`,
    ),
    check("label_name_present", sql`btrim(${t.name}) <> ''`),
    check("label_hex_color", sql`${t.color} ~ '^#[a-fA-F0-9]{6}$'`),
  ],
);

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
    ownerId: uuid("owner_id").references(() => appUsers.id, {
      onDelete: "restrict",
    }),
    folderId: uuid("folder_id"),
    isFavorite: boolean("is_favorite").notNull().default(false),
    pinnedAt: timestamp("pinned_at", { withTimezone: true }),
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
    index("graphs_owner_updated_idx").on(table.ownerId, table.updatedAt),
    unique().on(table.ownerId, table.id),
    index("graphs_owner_folder_idx").on(table.ownerId, table.folderId),
    check(
      "folder_requires_owner",
      sql`${table.folderId} is null or ${table.ownerId} is not null`,
    ),
    foreignKey({
      name: "graph_owned_folder",
      columns: [table.ownerId, table.folderId],
      foreignColumns: [folders.ownerId, folders.id],
    }),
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

export const graphWorkspaceLabels = pgTable(
  "graph_workspace_labels",
  {
    ownerId: uuid("owner_id").notNull(),
    graphId: uuid("graph_id").notNull(),
    labelId: uuid("label_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.graphId, t.labelId] }),
    index("assignments_owner_label_idx").on(t.ownerId, t.labelId),
    foreignKey({
      name: "assignment_owned_graph",
      columns: [t.ownerId, t.graphId],
      foreignColumns: [graphs.ownerId, graphs.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "assignment_owned_label",
      columns: [t.ownerId, t.labelId],
      foreignColumns: [workspaceLabels.ownerId, workspaceLabels.id],
    }).onDelete("cascade"),
  ],
);
