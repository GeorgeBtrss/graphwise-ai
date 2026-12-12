import { beforeEach, describe, expect, it } from "vitest";
import { graphSaveContent, useGraphStore } from "./graphStore";

describe("graph store", () => {
  beforeEach(() => useGraphStore.getState().reset());
  it("starts with an empty draft", () => {
    expect(graphSaveContent()).toEqual({
      name: "Untitled graph",
      nodes: [],
      edges: [],
    });
    expect(useGraphStore.getState().id).toBeNull();
  });
  it("tracks edits and strips transient React Flow state from saves", () => {
    useGraphStore
      .getState()
      .edit({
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
  it("loads saved content and clears dirty state", () => {
    useGraphStore.getState().edit({ name: "Changed" });
    useGraphStore
      .getState()
      .reset({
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
});
