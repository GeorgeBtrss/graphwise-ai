import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { GraphNodeData } from "@graphwise/shared";
import { useState } from "react";
import { useGraphStore } from "../stores/graphStore";

export function GraphNode({ id, data }: NodeProps<Node<GraphNodeData>>) {
  const expanded = useGraphStore((s) => s.expanded.has(id));
  const labels = useGraphStore((s) => s.nodeLabels);
  const [renaming, rename] = useState(false);
  const details = data.details ?? [];
  const hasBody = Boolean(data.description || details.length);
  return (
    <>
      <Handle type="target" position={Position.Top} />
      {renaming ? (
        <input
          autoFocus
          aria-label="Quick rename"
          className="nodrag w-full"
          maxLength={200}
          value={data.label}
          onFocus={() => useGraphStore.getState().beginGroup()}
          onBlur={() => {
            useGraphStore.getState().endGroup();
            rename(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          onChange={(e) =>
            useGraphStore.getState().changeNode(id, { label: e.target.value })
          }
        />
      ) : (
        <div
          className="node-title"
          onDoubleClick={(e) => {
            e.stopPropagation();
            rename(true);
          }}
        >
          {data.label || "Unnamed node"}
        </div>
      )}
      {!!data.labelIds?.length && (
        <div className="node-tags">
          {labels
            .filter((l) => data.labelIds?.includes(l.id))
            .map((l) => (
              <span className="node-tag" key={l.id}>
                <i style={{ backgroundColor: l.color }} />
                {l.name}
              </span>
            ))}
        </div>
      )}
      {hasBody && (
        <button
          className="nodrag detail-toggle"
          aria-expanded={expanded}
          onClick={(e) => {
            e.stopPropagation();
            const state = useGraphStore.getState();
            state.setExpanded(
              expanded
                ? [...state.expanded].filter((item) => item !== id)
                : [...state.expanded, id],
            );
          }}
        >
          {expanded
            ? "▾ Hide details"
            : "▸ Show details" +
              (details.length ? " (" + details.length + ")" : "")}
        </button>
      )}
      {hasBody && expanded && (
        <div className="node-content nowheel">
          {data.description && <p>{data.description}</p>}
          {!!details.length && (
            <ul>
              {details.map((d) => (
                <li key={d.id}>{d.text || "…"}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <Handle type="source" position={Position.Bottom} />
    </>
  );
}
