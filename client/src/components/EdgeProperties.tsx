import type { Edge } from "@xyflow/react";
import { useGraphStore } from "../stores/graphStore";
import { PropertyPanel } from "./PropertyPanel";

export function EdgeProperties({
  edge,
  close,
}: {
  edge: Edge;
  close: () => void;
}) {
  const from = useGraphStore(
    (s) => s.nodes.find((n) => n.id === edge.source)?.data.label,
  );
  const to = useGraphStore(
    (s) => s.nodes.find((n) => n.id === edge.target)?.data.label,
  );
  const store = useGraphStore.getState;
  return (
    <PropertyPanel title="Edge details" close={close}>
      <label>
        Connection name
        <input
          maxLength={80}
          placeholder="e.g. HTTPS"
          value={typeof edge.label === "string" ? edge.label : ""}
          onFocus={() => store().beginGroup()}
          onBlur={() => store().endGroup()}
          onChange={(e) => store().renameEdge(edge.id, e.target.value)}
        />
      </label>
      <dl className="my-5 grid gap-2">
        <dt className="text-xs text-[var(--muted)]">From</dt>
        <dd>{from || "Unnamed node"}</dd>
        <dt className="text-xs text-[var(--muted)]">To</dt>
        <dd>{to || "Unnamed node"}</dd>
      </dl>
      <button className="w-full" onClick={() => store().reverseEdge(edge.id)}>
        Reverse direction
      </button>
      <button
        className="w-full mt-3 text-rose-300"
        onClick={() => {
          store().removeEdge(edge.id);
          close();
        }}
      >
        Delete edge
      </button>
    </PropertyPanel>
  );
}
