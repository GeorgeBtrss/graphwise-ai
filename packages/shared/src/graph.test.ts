import { describe, expect, it } from "vitest";
import { graphSaveContentSchema, type GraphSaveContent } from "./graph.js";

function validGraph(): GraphSaveContent {
  return {
    name: "Architecture",
    nodes: [
      { id: "api", position: { x: -80, y: 120 }, data: { label: "API" } },
      { id: "db", position: { x: 420, y: 120 }, data: { label: "Database" } },
    ],
    edges: [{ id: "connection", source: "api", target: "db" }],
  };
}

describe("graphSaveContentSchema", () => {
  it("trims edge names and rejects empty or oversized values", () => {
    const graph = validGraph();
    const edge = graph.edges[0]!;
    edge.label = "  HTTPS  ";
    expect(graphSaveContentSchema.parse(graph).edges[0]?.label).toBe("HTTPS");
    for (const label of ["  ", "a".repeat(81)]) {
      edge.label = label;
      expect(graphSaveContentSchema.safeParse(graph).success).toBe(false);
    }
  });
  it("accepts a connected graph and trims user-facing text", () => {
    const graph = validGraph();
    graph.name = "  Architecture  ";
    graph.nodes[0]!.data.label = "  API  ";
    const parsed = graphSaveContentSchema.parse(graph);
    expect(parsed.name).toBe("Architecture");
    expect(parsed.nodes[0]!.data.label).toBe("API");
    expect(parsed.nodes[0]!.position.x).toBe(-80);
    expect(parsed.edges).toEqual(graph.edges);
  });

  it("accepts an empty graph", () => {
    expect(
      graphSaveContentSchema.safeParse({ name: "Empty", nodes: [], edges: [] })
        .success,
    ).toBe(true);
  });

  it.each(["", "   ", "x".repeat(121)])("rejects invalid name %j", (name) => {
    expect(
      graphSaveContentSchema.safeParse({ ...validGraph(), name }).success,
    ).toBe(false);
  });

  it.each(["nodes", "edges"] as const)("rejects duplicate %s IDs", (field) => {
    const graph = validGraph();
    if (field === "nodes") graph.nodes.push({ ...graph.nodes[0]! });
    else graph.edges.push({ ...graph.edges[0]! });
    const result = graphSaveContentSchema.safeParse(graph);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: [field, field === "nodes" ? 2 : 1, "id"],
          }),
        ]),
      );
    }
  });

  it.each(["source", "target"] as const)(
    "rejects a missing %s node",
    (endpoint) => {
      const graph = validGraph();
      graph.edges[0]![endpoint] = "missing";
      const result = graphSaveContentSchema.safeParse(graph);
      expect(result.success).toBe(false);
      if (!result.success)
        expect(result.error.issues[0]?.path).toEqual(["edges", 0, endpoint]);
    },
  );

  it.each([NaN, Infinity, -Infinity])(
    "rejects nonfinite coordinate %s",
    (x) => {
      const graph = validGraph();
      graph.nodes[0]!.position.x = x;
      expect(graphSaveContentSchema.safeParse(graph).success).toBe(false);
    },
  );

  it.each(["", " ", "x".repeat(201)])(
    "rejects invalid node label %j",
    (label) => {
      const graph = validGraph();
      graph.nodes[0]!.data.label = label;
      expect(graphSaveContentSchema.safeParse(graph).success).toBe(false);
    },
  );

  it("rejects oversized arrays", () => {
    const graph = validGraph();
    expect(
      graphSaveContentSchema.safeParse({
        ...graph,
        nodes: Array.from({ length: 501 }, (_, i) => ({
          ...graph.nodes[0]!,
          id: String(i),
        })),
        edges: [],
      }).success,
    ).toBe(false);
    expect(
      graphSaveContentSchema.safeParse({
        ...graph,
        edges: Array.from({ length: 2001 }, (_, i) => ({
          ...graph.edges[0]!,
          id: String(i),
        })),
      }).success,
    ).toBe(false);
  });

  it.each(["", "x".repeat(101)])("rejects invalid IDs %j", (id) => {
    const graph = validGraph();
    graph.nodes[0]!.id = id;
    expect(graphSaveContentSchema.safeParse(graph).success).toBe(false);
    graph.nodes[0]!.id = "api";
    graph.edges[0]!.id = id;
    expect(graphSaveContentSchema.safeParse(graph).success).toBe(false);
  });

  it("rejects unknown fields at every object level", () => {
    const graph = validGraph();
    const node = graph.nodes[0]!;
    const inputs = [
      { ...graph, ownerId: "client-supplied" },
      { ...graph, nodes: [{ ...node, selected: true }, graph.nodes[1]] },
      {
        ...graph,
        nodes: [
          { ...node, position: { ...node.position, z: 0 } },
          graph.nodes[1],
        ],
      },
      {
        ...graph,
        nodes: [
          { ...node, data: { ...node.data, extra: true } },
          graph.nodes[1],
        ],
      },
      { ...graph, edges: [{ ...graph.edges[0], selected: true }] },
    ];
    for (const input of inputs)
      expect(graphSaveContentSchema.safeParse(input).success).toBe(false);
  });

  it("rejects self-connections", () => {
    const graph = validGraph();
    graph.edges.push({ id: "self", source: "api", target: "api" });
    expect(graphSaveContentSchema.safeParse(graph).success).toBe(false);
  });

  it.each([
    { source: "api", target: "db" },
    { source: "db", target: "api" },
  ])("rejects repeated node pairs: %j", (connection) => {
    const graph = validGraph();
    graph.edges.push({ id: "duplicate", ...connection });
    expect(graphSaveContentSchema.safeParse(graph).success).toBe(false);
  });

  it("allows cycles through distinct node pairs", () => {
    const graph = validGraph();
    graph.nodes.push({
      id: "web",
      position: { x: 0, y: 0 },
      data: { label: "Web" },
    });
    graph.edges.push(
      { id: "db-web", source: "db", target: "web" },
      { id: "web-api", source: "web", target: "api" },
    );
    expect(graphSaveContentSchema.safeParse(graph).success).toBe(true);
  });
});
