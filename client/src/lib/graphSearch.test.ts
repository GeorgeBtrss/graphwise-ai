import { expect, it } from "vitest";
import { searchNodes } from "./graphSearch";
const labels = [
  { id: "a", name: "Backend", color: "#ffffff" },
  { id: "b", name: "Storage", color: "#111111" },
];
const nodes = [
  {
    id: "1",
    position: { x: 0, y: 0 },
    data: {
      label: "Gateway",
      description: "Public requests",
      details: [{ id: "p", text: "Validates sessions" }],
      labelIds: ["a"],
    },
  },
  {
    id: "2",
    position: { x: 0, y: 0 },
    data: { label: "Public cache", labelIds: ["b"] },
  },
  { id: "3", position: { x: 0, y: 0 }, data: { label: "Public cache" } },
];
it.each([" GateWAY ", "request", "sessions", "backEND"])("finds %s", (q) => {
  expect(searchNodes(nodes, labels, q, [])).toEqual(nodes.slice(0, 1));
});
it("combines text with any selected label and ignores deleted filters", () => {
  expect(searchNodes(nodes, labels, "public", ["a", "b"])).toEqual(
    nodes.slice(0, 2),
  );
  expect(searchNodes(nodes, labels, "cache", ["a"])).toEqual([]);
  expect(searchNodes(nodes, labels, "", ["gone"])).toBe(nodes);
});
it("keeps stable result order at the graph limit", () => {
  const full = Array.from({ length: 500 }, (_, i) => ({
    id: String(i),
    position: { x: 0, y: i },
    data: { label: "Service " + i },
  }));
  expect(searchNodes(full, [], "SERVICE 49", []).map((n) => n.id)).toEqual([
    "49",
    ...full.slice(490).map((n) => n.id),
  ]);
});
