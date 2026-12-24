import { beforeEach, describe, expect, it } from "vitest";
import { graphSaveContent, useGraphStore } from "./graphStore";
import type { GraphResponse } from "@graphwise/shared";

const connectedGraph: GraphResponse = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Architecture",
  nodes: [
    { id: "api", position: { x: 0, y: 0 }, data: { label: "API" } },
    { id: "db", position: { x: 200, y: 0 }, data: { label: "Database" } },
  ],
  edges: [{ id: "connection", source: "api", target: "db" }],
  version: 1,
  createdAt: "2026-12-12T00:00:00.000Z",
  updatedAt: "2026-12-12T00:00:00.000Z",
};

describe("graph store", () => {
  beforeEach(() => useGraphStore.getState().reset());
  it("keeps named connection edits reversible and guards both directions", () => {
    const store = useGraphStore.getState;
    store().reset({ ...connectedGraph, edges: [] });
    expect(store().connect("api", "api")).toBeNull();
    expect(store().connect("api", "missing")).toBeNull();
    const id = store().connect("api", "db", " Queries ")!;
    expect(store().connect("api", "db")).toBeNull();
    expect(store().connect("db", "api")).toBeNull();
    expect(store().past).toHaveLength(1);
    store().renameEdge(id, "SQL");
    store().reverseEdge(id);
    const reversed = { id, source: "db", target: "api", label: "SQL" };
    expect(graphSaveContent().edges).toEqual([reversed]);
    store().removeEdge(id);
    expect(store().nodes).toHaveLength(2);
    store().undo();
    expect(graphSaveContent().edges).toEqual([reversed]);
    store().undo();
    store().undo();
    expect(graphSaveContent().edges).toEqual([
      { id, source: "api", target: "db", label: "Queries" },
    ]);
    store().redo();
    store().renameEdge(id, " ");
    expect(graphSaveContent().edges[0]).not.toHaveProperty("label");
  });
  it("starts with an empty draft", () => {
    expect(graphSaveContent()).toEqual({
      name: "Untitled graph",
      nodeLabels: [],
      nodes: [],
      edges: [],
    });
    expect(useGraphStore.getState().id).toBeNull();
  });
  it("tracks edits and strips transient React Flow state from saves", () => {
    useGraphStore.getState().edit({
      nodes: [
        {
          id: "a",
          position: { x: 5, y: 6 },
          data: { label: "API" },
          selected: true,
          measured: { width: 50 },
        },
      ],
    });
    expect(useGraphStore.getState().dirty).toBe(true);
    expect(graphSaveContent().nodes).toEqual([
      { id: "a", position: { x: 5, y: 6 }, data: { label: "API" } },
    ]);
  });

  it("keeps rich data on rename, ignores collapse and undoes shared label removal in one step", () => {
    const store = useGraphStore.getState;
    const description = "Routes traffic";
    const details = [{ id: "x", text: "Check session" }];
    const nodeLabels = [{ id: "b", name: "Backend", color: "#abcdef" }];
    store().reset({
      ...connectedGraph,
      nodeLabels,
      nodes: connectedGraph.nodes.map((n) => ({
        ...n,
        data: { ...n.data, description, details, labelIds: ["b"] },
      })),
    });
    store().setExpanded([]);
    expect(store().dirty).toBe(false);
    store().changeNode("api", { label: "Gateway" });
    store().removeLabel("b");
    expect(
      graphSaveContent().nodes.every((n) => !n.data.labelIds?.length),
    ).toBe(true);
    store().undo();
    expect(graphSaveContent().nodeLabels).toEqual(nodeLabels);
    expect(graphSaveContent().nodes[0]?.data).toEqual({
      label: "Gateway",
      description,
      details,
      labelIds: ["b"],
    });
    expect(graphSaveContent().nodes[1]?.data.labelIds).toEqual(["b"]);
    store().undo();
    expect(store().dirty).toBe(false);
    store().redo();
    store().redo();
    expect(graphSaveContent().nodeLabels).toEqual([]);
  });
  it("loads saved content and clears dirty state", () => {
    useGraphStore.getState().edit({ name: "Changed" });
    useGraphStore.getState().reset({
      id: "00000000-0000-4000-8000-000000000001",
      name: "Saved",
      nodes: [],
      edges: [],
      version: 1,
      createdAt: "2026-12-12T00:00:00.000Z",
      updatedAt: "2026-12-12T00:00:00.000Z",
    });
    expect(useGraphStore.getState().dirty).toBe(false);
    expect(graphSaveContent().name).toBe("Saved");
  });

  it("undoes and redoes deleting a node with its connected edge atomically", () => {
    const store = useGraphStore.getState;
    store().reset(connectedGraph);
    store().edit({ nodes: [connectedGraph.nodes[0]!], edges: [] });
    store().undo();
    expect(graphSaveContent()).toMatchObject({
      nodes: connectedGraph.nodes,
      edges: connectedGraph.edges,
    });
    expect(store().dirty).toBe(false);
    store().redo();
    expect(graphSaveContent().nodes).toHaveLength(1);
    expect(graphSaveContent().edges).toEqual([]);
    expect(store().dirty).toBe(true);
  });

  it("groups repeated edits and split canvas deletion callbacks into single steps", () => {
    const store = useGraphStore.getState;
    store().reset(connectedGraph);
    store().beginGroup();
    store().edit({ name: "A" });
    store().edit({ name: "Architecture edited" });
    store().endGroup();
    store().beginGroup();
    store().edit({ edges: [] });
    store().edit({ nodes: [connectedGraph.nodes[0]!] });
    store().endGroup();
    store().undo();
    expect(graphSaveContent().edges).toEqual(connectedGraph.edges);
    expect(graphSaveContent().name).toBe("Architecture edited");
    store().undo();
    expect(graphSaveContent().name).toBe("Architecture");
    expect(store().past).toHaveLength(0);
    store().redo();
    expect(graphSaveContent().name).toBe("Architecture edited");
  });

  it("clears redo on a new edit but ignores transient and no-op edits", () => {
    const store = useGraphStore.getState;
    store().reset(connectedGraph);
    store().edit({ name: "Changed" });
    store().undo();
    store().edit({
      nodes: connectedGraph.nodes.map((node) => ({
        ...node,
        selected: true,
        measured: { width: 100 },
      })),
    });
    expect(store().past).toHaveLength(0);
    expect(store().future).toHaveLength(1);
    expect(store().dirty).toBe(false);
    store().edit({ name: "Different" });
    expect(store().future).toHaveLength(0);
    store().redo();
    expect(graphSaveContent().name).toBe("Different");
  });

  it("keeps history across saves and tracks the last saved content", () => {
    const store = useGraphStore.getState;
    store().reset(connectedGraph);
    store().edit({ name: "Saved edit" });
    store().markSaved(
      { ...connectedGraph, name: "Saved edit" },
      store().revision,
    );
    expect(store().past).toHaveLength(1);
    expect(store().dirty).toBe(false);
    store().undo();
    expect(store().dirty).toBe(true);
    store().redo();
    expect(store().dirty).toBe(false);
    expect(store().id).toBe(connectedGraph.id);
  });

  it("does not overwrite an edit or undo made during a save", () => {
    const store = useGraphStore.getState;
    store().reset(connectedGraph);
    store().edit({ name: "Submitted" });
    const submittedRevision = store().revision;
    store().undo();
    store().markSaved(
      { ...connectedGraph, name: "Submitted" },
      submittedRevision,
    );
    expect(graphSaveContent().name).toBe("Architecture");
    expect(store().dirty).toBe(true);
    store().redo();
    expect(graphSaveContent().name).toBe("Submitted");
    expect(store().dirty).toBe(false);
  });

  it("caps history at 100 steps and clears it on opening another graph", () => {
    const store = useGraphStore.getState;
    for (let i = 0; i < 105; i++) store().edit({ name: `Edit ${i}` });
    expect(store().past).toHaveLength(100);
    for (let i = 0; i < 101; i++) store().undo();
    expect(graphSaveContent().name).toBe("Edit 4");
    store().reset(connectedGraph);
    expect(store().past).toEqual([]);
    expect(store().future).toEqual([]);
    store().reset();
    expect(store().past).toEqual([]);
    expect(store().future).toEqual([]);
  });

  it("drops a group that returns to its starting point and handles empty history", () => {
    const store = useGraphStore.getState;
    store().reset(connectedGraph);
    const revision = store().revision;
    store().undo();
    store().redo();
    expect(store().revision).toBe(revision);
    store().beginGroup();
    store().edit({ name: "Temporary" });
    store().edit({ name: connectedGraph.name });
    store().endGroup();
    expect(store().past).toEqual([]);
    expect(store().dirty).toBe(false);
  });

  it("preserves newer edits and the assigned ID when a new graph finishes saving", () => {
    const store = useGraphStore.getState;
    store().edit({ name: "Submitted" });
    const revision = store().revision;
    store().edit({ name: "Newer edit" });
    store().markSaved(
      { ...connectedGraph, name: "Submitted", nodes: [], edges: [] },
      revision,
    );
    expect(graphSaveContent().name).toBe("Newer edit");
    expect(store().id).toBe(connectedGraph.id);
    expect(store().dirty).toBe(true);
    store().undo();
    expect(store().dirty).toBe(false);
  });
});
