import { expect, it } from "vitest";
import { graphSaveContentSchema as schema } from "./graph.js";
const label = { id: "b", name: "Backend", color: "#abcdef" };
const point = { id: "d", text: "Check tokens" };
const data = { label: "API", details: [point], labelIds: ["b"] };
const node = { id: "n", position: { x: 0, y: 1 }, data };
const graph = { name: "App", nodes: [node], edges: [], nodeLabels: [label] };
it("accepts legacy titles and enhanced nodes", () => {
  expect(schema.parse(graph)).toEqual(graph);
  expect(
    schema.safeParse({
      ...graph,
      nodeLabels: undefined,
      nodes: [{ ...node, data: { label: "API" } }],
    }).success,
  ).toBe(true);
});
it("rejects ambiguous definitions, dangling references and invalid node details", () => {
  for (const patch of [
    { labelIds: ["x"] },
    { labelIds: ["b", "b"] },
    { description: "x".repeat(501) },
    { details: [point, point] },
    { details: [{ ...point, text: " " }] },
    { details: [{ ...point, text: "x".repeat(161) }] },
  ])
    expect(
      schema.safeParse({
        ...graph,
        nodes: [{ ...node, data: { ...data, ...patch } }],
      }).success,
    ).toBe(false);
  for (const nodeLabels of [
    [label, { ...label, name: "Other" }],
    [label, { ...label, id: "2", name: " BACKEND " }],
    [{ ...label, color: "red" }],
  ])
    expect(schema.safeParse({ ...graph, nodeLabels }).success).toBe(false);
});
