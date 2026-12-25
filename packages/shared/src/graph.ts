import { z } from "zod";

const idSchema = z.string().min(1).max(100);

export const nodeLabelSchema = z.strictObject({
  id: idSchema,
  name: z.string().trim().min(1).max(48),
  color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
});
export type NodeLabel = z.infer<typeof nodeLabelSchema>;
const definitions = z
  .array(nodeLabelSchema)
  .max(50)
  .refine(
    (labels) =>
      new Set(labels.map((l) => l.id)).size === labels.length &&
      new Set(labels.map((l) => l.name.toLowerCase())).size === labels.length,
    "Node label IDs and names must be unique",
  );

const nodeSchema = z.strictObject({
  id: idSchema,
  position: z.strictObject({
    x: z.number().finite(),
    y: z.number().finite(),
  }),
  data: z.strictObject({
    label: z.string().trim().min(1).max(200),
    description: z.string().max(500).optional(),
    details: z
      .array(
        z.strictObject({
          id: idSchema,
          text: z.string().trim().min(1).max(160),
        }),
      )
      .max(20)
      .refine(
        (items) => new Set(items.map((item) => item.id)).size === items.length,
        "Duplicate detail ID",
      )
      .optional(),
    labelIds: z
      .array(idSchema)
      .max(8)
      .refine((ids) => new Set(ids).size === ids.length, "Duplicate node label")
      .optional(),
  }),
});

const edgeSchema = z.strictObject({
  id: idSchema,
  source: idSchema,
  target: idSchema,
  label: z.string().trim().min(1).max(80).optional(),
});

export const graphNameSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
});

// Server-owned metadata and transient canvas state are not save content.
export const graphSaveContentSchema = z
  .strictObject({
    ...graphNameSchema.shape,
    nodes: z.array(nodeSchema).max(500),
    edges: z.array(edgeSchema).max(2000),
    nodeLabels: definitions.optional(),
    supportsEdgeLabels: z.literal(true).optional(),
  })
  .superRefine((graph, ctx) => {
    const nodeIds = new Set<string>();
    const labels = new Set(graph.nodeLabels?.map((l) => l.id));
    graph.nodes.forEach((node, index) => {
      if (node.data.labelIds?.some((id) => !labels.has(id))) {
        ctx.addIssue({
          code: "custom",
          path: ["nodes", index, "data", "labelIds"],
          message: "Unknown node label",
        });
      }
      if (nodeIds.has(node.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["nodes", index, "id"],
          message: "Node IDs must be unique within the graph",
        });
      }
      nodeIds.add(node.id);
    });

    const edgeIds = new Set<string>();
    const connectedPairs = new Set<string>();
    graph.edges.forEach((edge, index) => {
      if (edge.source === edge.target) {
        ctx.addIssue({
          code: "custom",
          path: ["edges", index, "target"],
          message: "A node cannot connect to itself",
        });
      }
      const pair = JSON.stringify([edge.source, edge.target].sort());
      if (connectedPairs.has(pair)) {
        ctx.addIssue({
          code: "custom",
          path: ["edges", index],
          message: "Only one edge is allowed between a pair of nodes",
        });
      }
      connectedPairs.add(pair);
      if (edgeIds.has(edge.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["edges", index, "id"],
          message: "Edge IDs must be unique within the graph",
        });
      }
      edgeIds.add(edge.id);

      for (const endpoint of ["source", "target"] as const) {
        if (!nodeIds.has(edge[endpoint])) {
          ctx.addIssue({
            code: "custom",
            path: ["edges", index, endpoint],
            message: "Edge endpoint must reference an existing node",
          });
        }
      }
    });
  });

export type GraphSaveContent = z.infer<typeof graphSaveContentSchema>;
export type GraphNodeData = GraphSaveContent["nodes"][number]["data"];
export const graphCreateSchema = graphSaveContentSchema.safeExtend({
  folderId: z.uuid().optional(),
});
export type GraphCreateContent = z.infer<typeof graphCreateSchema>;

export const graphIdSchema = z.uuid();
export const graphQuerySchema = z.strictObject({});
const graphMetadataSchema = z.object({
  id: graphIdSchema,
  name: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export const graphSummarySchema = graphMetadataSchema.extend({
  folderId: z.uuid().nullable(),
  labelIds: z.array(z.uuid()),
  isFavorite: z.boolean(),
  pinnedAt: z.iso.datetime().nullable(),
  nodeCount: z.number().int().nonnegative(),
  edgeCount: z.number().int().nonnegative(),
});
export const graphResponseSchema = graphMetadataSchema.extend({
  version: z.number().int().positive(),
  nodeLabels: definitions.optional(),
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
});
export const graphListSchema = z.array(graphSummarySchema);
export type GraphSummary = z.infer<typeof graphSummarySchema>;
export type GraphResponse = z.infer<typeof graphResponseSchema>;
