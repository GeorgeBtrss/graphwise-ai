import { useEffect, useRef, useState, useMemo } from "react";
import { NodeSearch } from "./NodeSearch";
import { searchNodes } from "../lib/graphSearch";
import { graphApi } from "../api/graphs";
import { graphSaveContent, useGraphStore } from "../stores/graphStore";
import { GraphCanvas } from "./GraphCanvas";
import { EdgeProperties } from "./EdgeProperties";
import { nextPosition } from "../lib/nodePlacement";
import { NodeProperties } from "./NodeProperties";
import { ResponsivePanel } from "./ResponsivePanel";
import "./editor.css";

export function GraphEditor({
  onClose,
  folderId,
}: {
  onClose: () => void;
  folderId?: string;
}) {
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const name = useGraphStore((s) => s.name);
  const nodes = useGraphStore((s) => s.nodes);
  const labels = useGraphStore((s) => s.nodeLabels);
  const [query, setQuery] = useState("");
  const [selectedLabels, setFilters] = useState<string[]>([]);
  const field = useRef<HTMLInputElement>(null);
  const filters = useMemo(
    () => selectedLabels.filter((id) => labels.some((l) => l.id === id)),
    [labels, selectedLabels],
  );
  const results = useMemo(
    () => searchNodes(nodes, labels, query, filters),
    [nodes, labels, query, filters],
  );
  const [inspected, setInspected] = useState<
    { node: string } | { edge: string } | null
  >(null);
  const inspect = (id: string | null) =>
    setInspected(id === null ? null : { node: id });
  const inspectEdge = (id: string) => setInspected({ edge: id });
  const [destination, setDestination] = useState<{ id: string } | null>(null);
  function jump(id: string) {
    field.current?.closest("dialog")?.close();
    setInspected(null);
    setDestination({ id });
  }
  const pendingNode = useRef<string | null>(null);
  const current =
    inspected && "node" in inspected
      ? nodes.find((n) => n.id === inspected.node)
      : undefined;
  const edge = useGraphStore((s) =>
    inspected && "edge" in inspected
      ? s.edges.find((e) => e.id === inspected.edge)
      : undefined,
  );
  const dirty = useGraphStore((s) => s.dirty);
  const canUndo = useGraphStore((s) => s.past.length > 0);
  const canRedo = useGraphStore((s) => s.future.length > 0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (useGraphStore.getState().dirty) event.preventDefault();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.isComposing
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.closest("input, textarea, select") || target.isContentEditable)
      )
        return;
      const key = event.key.toLowerCase();
      if (key === "z" || (key === "y" && event.ctrlKey)) {
        event.preventDefault();
        if (event.shiftKey || key === "y") useGraphStore.getState().redo();
        else useGraphStore.getState().undo();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);
  async function save() {
    setSaving(true);
    setMessage("");
    const revision = useGraphStore.getState().revision;
    try {
      const graph = await graphApi.save(
        useGraphStore.getState().id,
        graphSaveContent(),
        folderId,
      );
      if (!active.current) return;
      useGraphStore.getState().markSaved(graph, revision);
      setMessage("Graph saved");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <header className="editor-tools">
        <button
          disabled={saving}
          onClick={() => {
            if (!dirty || window.confirm("Discard unsaved changes?")) onClose();
          }}
        >
          Graphs
        </button>
        <input
          aria-label="Graph name"
          maxLength={120}
          className="graph-title"
          value={name}
          onFocus={() => useGraphStore.getState().beginGroup()}
          onBlur={() => useGraphStore.getState().endGroup()}
          onChange={(e) =>
            useGraphStore.getState().edit({ name: e.target.value })
          }
        />
        <button
          disabled={!canUndo}
          onClick={() => useGraphStore.getState().undo()}
          title="Undo (Ctrl/Cmd+Z)"
        >
          Undo
        </button>
        <button
          disabled={!canRedo}
          onClick={() => useGraphStore.getState().redo()}
          title="Redo (Ctrl/Cmd+Shift+Z or Ctrl+Y)"
        >
          Redo
        </button>
        <span className={dirty ? "unsaved" : "saved"}>
          {dirty ? "Unsaved changes" : "Saved"}
        </span>
        <button
          className="primary"
          disabled={saving}
          onClick={() => void save()}
        >
          {saving ? "Saving…" : "Save graph"}
        </button>
      </header>
      <div className="editor-layout">
        <span
          className={message === "Graph saved" ? "save-note" : "save-error"}
          role="status"
        >
          {message}
        </span>
        <ResponsivePanel title="Nodes">
          <aside aria-label="Graph nodes" className="node-panel">
            <div className="flex items-center justify-between mb-5">
              <strong>Nodes · {nodes.length}</strong>
              <button
                onClick={() => {
                  const state = useGraphStore.getState();
                  const id = crypto.randomUUID();
                  pendingNode.current = id;
                  state.edit({
                    nodes: [
                      ...state.nodes,
                      {
                        id,
                        position: nextPosition(state.nodes),
                        data: { label: "New node" },
                      },
                    ],
                  });
                }}
              >
                <span aria-hidden="true">＋ </span>Add node
              </button>
            </div>
            <NodeSearch
              query={query}
              setQuery={setQuery}
              labels={labels}
              filters={filters}
              setFilters={setFilters}
              count={results.length}
              field={field}
            />
            {nodes.some(
              (n) => n.data.description || n.data.details?.length,
            ) && (
              <div className="flex gap-2 mb-3 text-sm">
                <button
                  onClick={() =>
                    useGraphStore.getState().setExpanded(nodes.map((n) => n.id))
                  }
                >
                  Expand all
                </button>
                <button
                  onClick={() => useGraphStore.getState().setExpanded([])}
                >
                  Collapse all
                </button>
              </div>
            )}
            <p className="node-help">
              Drag between handles or open node details to connect. Select an
              edge to edit it.
            </p>
            {results.map((node) => (
              <div
                key={node.id}
                className="node-row"
                data-selected={node.selected}
              >
                <button
                  className="jump"
                  aria-label={"Go to " + node.data.label}
                  title="Centre on node"
                  onClick={() => jump(node.id)}
                >
                  ◎
                </button>
                <input
                  aria-label="Node label"
                  maxLength={200}
                  className="min-w-0 flex-1 px-3"
                  value={node.data.label}
                  onFocus={() => useGraphStore.getState().beginGroup()}
                  onBlur={() => useGraphStore.getState().endGroup()}
                  onChange={(e) => {
                    const state = useGraphStore.getState();
                    state.changeNode(node.id, { label: e.target.value });
                  }}
                />
                <button
                  aria-label={"Details for " + node.data.label}
                  onClick={(e) => {
                    e.currentTarget.closest("dialog")?.close();
                    inspect(node.id);
                  }}
                >
                  ⋯
                </button>
                <button
                  aria-label={`Remove ${node.data.label}`}
                  onClick={() => {
                    const state = useGraphStore.getState();
                    state.edit({
                      nodes: state.nodes.filter((item) => item.id !== node.id),
                      edges: state.edges.filter(
                        (edge) =>
                          edge.source !== node.id && edge.target !== node.id,
                      ),
                    });
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </aside>
        </ResponsivePanel>
        <div className="min-w-40 flex-1">
          <GraphCanvas
            destination={destination}
            inspect={inspect}
            inspectEdge={inspectEdge}
            pendingNode={pendingNode}
          />
        </div>
        {edge && (
          <EdgeProperties
            key={edge.id}
            edge={edge}
            close={() => inspect(null)}
          />
        )}
        {current && (
          <NodeProperties
            jump={jump}
            key={current.id}
            id={current.id}
            data={current.data}
            inspectEdge={inspectEdge}
            close={() => inspect(null)}
          />
        )}
      </div>
    </>
  );
}
