import { create } from "zustand";
import type { Edge, Node } from "@xyflow/react";
import type {
  GraphResponse,
  GraphSaveContent,
  GraphNodeData,
  NodeLabel,
} from "@graphwise/shared";

type GraphState = {
  id: string | null;
  name: string;
  dirty: boolean;
  revision: number;
  nodes: Node<GraphNodeData>[];
  nodeLabels: NodeLabel[];
  expanded: Set<string>;
  setExpanded: (ids: string[]) => void;
  changeNode: (id: string, patch: Partial<GraphNodeData>) => void;
  removeLabel: (id: string) => void;
  edges: Edge[];
  connect: (source: string, target: string, label?: string) => string | null;
  renameEdge: (id: string, label: string) => void;
  reverseEdge: (id: string) => void;
  removeEdge: (id: string) => void;
  past: GraphSaveContent[];
  future: GraphSaveContent[];
  savedContent: GraphSaveContent | null;
  group: { before: GraphSaveContent; recorded: boolean } | null;
  reset: (graph?: GraphResponse) => void;
  edit: (
    patch: Partial<Pick<GraphState, "nodes" | "edges" | "name" | "nodeLabels">>,
  ) => void;
  beginGroup: () => void;
  endGroup: () => void;
  undo: () => void;
  redo: () => void;
  markSaved: (graph: GraphResponse, revision: number) => void;
};

export function canConnect(
  { nodes, edges }: Pick<GraphState, "nodes" | "edges">,
  source: string,
  target: string,
) {
  return (
    source !== target &&
    edges.length < 2000 &&
    nodes.some((n) => n.id === source) &&
    nodes.some((n) => n.id === target) &&
    !edges.some(
      (e) =>
        (e.source === source && e.target === target) ||
        (e.source === target && e.target === source),
    )
  );
}

function sameContent(a: GraphSaveContent, b: GraphSaveContent | null) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// React Flow may not remeasure unchanged DOM after restoring a snapshot.
// Keep dimensions local until the next resize, never in the save payload.
function restoreNodes(
  snapshot: GraphSaveContent,
  current: GraphState["nodes"],
) {
  const sizes = new Map(current.map((node) => [node.id, node.measured]));
  return snapshot.nodes.map((node) => {
    const measured = sizes.get(node.id);
    return measured ? { ...node, measured } : node;
  });
}

export const useGraphStore = create<GraphState>((set, get) => ({
  id: null,
  name: "Untitled graph",
  dirty: false,
  revision: 0,
  nodes: [],
  nodeLabels: [],
  expanded: new Set(),
  setExpanded: (ids) => set({ expanded: new Set(ids) }),
  changeNode: (id, patch) =>
    get().edit({
      nodes: get().nodes.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, ...patch } } : n,
      ),
    }),
  removeLabel: (id) =>
    get().edit({
      nodeLabels: get().nodeLabels.filter((label) => label.id !== id),
      nodes: get().nodes.map((n) =>
        n.data.labelIds?.includes(id)
          ? {
              ...n,
              data: {
                ...n.data,
                labelIds: n.data.labelIds.filter((value) => value !== id),
              },
            }
          : n,
      ),
    }),
  edges: [],
  connect: (source, target, label) => {
    const state = get();
    if (!canConnect(state, source, target)) return null;
    const id = crypto.randomUUID();
    state.edit({
      edges: [
        ...state.edges,
        { id, source, target, label: label?.trim() || undefined },
      ],
    });
    return id;
  },
  renameEdge: (id, label) =>
    get().edit({
      edges: get().edges.map((e) => (e.id === id ? { ...e, label } : e)),
    }),
  reverseEdge: (id) =>
    get().edit({
      edges: get().edges.map((e) =>
        e.id === id ? { ...e, source: e.target, target: e.source } : e,
      ),
    }),
  removeEdge: (id) =>
    get().edit({ edges: get().edges.filter((e) => e.id !== id) }),
  past: [],
  future: [],
  savedContent: null,
  group: null,
  reset: (graph) =>
    set((state) => ({
      id: graph?.id ?? null,
      name: graph?.name ?? "Untitled graph",
      nodes: graph?.nodes ?? [],
      nodeLabels: graph?.nodeLabels ?? [],
      expanded: new Set(graph?.nodes.map((n) => n.id)),
      edges: graph?.edges ?? [],
      dirty: false,
      revision: state.revision + 1,
      past: [],
      future: [],
      group: null,
      savedContent: graph ? saveContent(graph) : null,
    })),
  edit: (patch) =>
    set((state) => {
      const before = saveContent(state);
      const after = saveContent({ ...state, ...patch });
      if (sameContent(before, after)) return patch;
      return {
        ...patch,
        past: state.group?.recorded
          ? state.past
          : [...state.past, before].slice(-100),
        future: [],
        group: state.group ? { ...state.group, recorded: true } : null,
        dirty: !sameContent(after, state.savedContent),
        revision: state.revision + 1,
      };
    }),
  beginGroup: () => {
    get().endGroup();
    set({ group: { before: saveContent(get()), recorded: false } });
  },
  endGroup: () =>
    set((state) => ({
      // A text edit or drag that returns to its starting point has no undo step.
      past:
        state.group?.recorded &&
        sameContent(saveContent(state), state.group.before)
          ? state.past.slice(0, -1)
          : state.past,
      group: null,
    })),
  undo: () => {
    get().endGroup();
    set((state) => {
      const previous = state.past.at(-1);
      if (!previous) return state;
      return {
        ...previous,
        nodes: restoreNodes(previous, state.nodes),
        nodeLabels: previous.nodeLabels ?? [],
        past: state.past.slice(0, -1),
        future: [saveContent(state), ...state.future].slice(0, 100),
        dirty: !sameContent(previous, state.savedContent),
        revision: state.revision + 1,
      };
    });
  },
  redo: () => {
    get().endGroup();
    set((state) => {
      const next = state.future[0];
      if (!next) return state;
      return {
        ...next,
        nodes: restoreNodes(next, state.nodes),
        nodeLabels: next.nodeLabels ?? [],
        past: [...state.past, saveContent(state)].slice(-100),
        future: state.future.slice(1),
        dirty: !sameContent(next, state.savedContent),
        revision: state.revision + 1,
      };
    });
  },
  markSaved: (graph, revision) =>
    set((state) => {
      const savedContent = saveContent(graph);
      // The response acknowledges the submitted revision, not edits made while awaiting it.
      const current =
        state.revision === revision ? savedContent : saveContent(state);
      return {
        ...(state.revision === revision
          ? { ...savedContent, nodes: restoreNodes(savedContent, state.nodes) }
          : {}),
        id: graph.id,
        savedContent,
        dirty: !sameContent(current, savedContent),
      };
    }),
}));

function saveContent({
  name,
  nodeLabels,
  nodes,
  edges,
}: Pick<GraphState, "name" | "nodes" | "edges"> & {
  nodeLabels?: NodeLabel[];
}): GraphSaveContent & { nodeLabels: NodeLabel[] } {
  // React Flow adds selection and measurements; persist only the shared contract.
  return {
    name,
    nodeLabels: nodeLabels ?? [],
    nodes: nodes.map(({ id, position, data }) => ({
      id,
      position: { x: position.x, y: position.y },
      data: {
        label: data.label,
        description: data.description,
        details: data.details,
        labelIds: data.labelIds,
      },
    })),
    edges: edges.map(({ id, source, target, label }) => ({
      id,
      source,
      target,
      ...(typeof label === "string" && label.trim() ? { label } : {}),
    })),
  };
}

export function graphSaveContent(): GraphSaveContent {
  return saveContent(useGraphStore.getState());
}
