import type { GraphSummary } from "@graphwise/shared";

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export function GraphCard({
  graph,
  disabled,
  onOpen,
}: {
  graph: GraphSummary;
  disabled: boolean;
  onOpen: (id: string) => void;
}) {
  const { id, name, nodeCount, edgeCount, updatedAt } = graph;
  return (
    <li className="graph-card">
      <button
        className="open-graph"
        disabled={disabled}
        onClick={() => onOpen(id)}
      >
        {name}
      </button>
      <p className="my-4 text-sm text-slate-300">
        {nodeCount} {nodeCount === 1 ? "node" : "nodes"}{" "}
        <span className="mx-1 text-sky-400">·</span> {edgeCount}{" "}
        {edgeCount === 1 ? "edge" : "edges"}
      </p>
      <p className="mt-auto border-t border-slate-700/70 pt-3 text-xs text-slate-400">
        Edited{" "}
        <time dateTime={updatedAt}>
          {dateFormat.format(new Date(updatedAt))}
        </time>
      </p>
    </li>
  );
}
