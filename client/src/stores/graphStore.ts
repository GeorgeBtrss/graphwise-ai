import { create } from "zustand";
import type { Edge, Node } from "@xyflow/react";
import type { GraphResponse, GraphSaveContent } from "@graphwise/shared";

type GraphState = {
  id: string | null;
  name: string;
  dirty: boolean;
  revision: number;
  nodes: Node<{ label: string }>[];
  edges: Edge[];
  reset: (graph?: GraphResponse) => void;
  edit: (patch: Partial<Pick<GraphState, "nodes" | "edges" | "name">>) => void;
};

export const useGraphStore = create<GraphState>((set) => ({
  id: null,
  name: "Untitled graph",
  dirty: false,
  revision: 0,
  nodes: [],
  edges: [],
  reset: (graph) =>
    set((state) => ({
      id: graph?.id ?? null,
      name: graph?.name ?? "Untitled graph",
      nodes: graph?.nodes ?? [],
      edges: graph?.edges ?? [],
      dirty: false,
      revision: state.revision + 1,
    })),
  edit: (patch) =>
    set((state) => ({ ...patch, dirty: true, revision: state.revision + 1 })),
}));

export function graphSaveContent(): GraphSaveContent {
  const { name, nodes, edges } = useGraphStore.getState();
  // React Flow adds selection and measurements; persist only the shared contract.
  return {
    name,
    nodes: nodes.map(({ id, position, data }) => ({
      id,
      position: { x: position.x, y: position.y },
      data: { label: data.label },
    })),
    edges: edges.map(({ id, source, target }) => ({ id, source, target })),
  };
}
