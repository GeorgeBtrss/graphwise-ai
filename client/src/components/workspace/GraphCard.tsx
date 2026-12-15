import type { GraphSummary } from "@graphwise/shared";
import { useEffect, useRef, useState } from "react";
import { GraphDialog, type GraphAction } from "./GraphDialog";

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export function GraphCard({
  graph,
  disabled,
  onOpen,
  onChanged,
}: {
  graph: GraphSummary;
  disabled: boolean;
  onOpen: (id: string) => void;
  onChanged: (name?: string) => void;
}) {
  const { id, name, nodeCount, edgeCount, updatedAt } = graph;
  const [expanded, setExpanded] = useState(false);
  const [action, setAction] = useState<GraphAction | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!expanded) return;
    function outside(event: Event) {
      if (
        event.target instanceof Node &&
        !actions.current?.contains(event.target)
      )
        setExpanded(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [expanded]);
  return (
    <li className="graph-card">
      <button
        className="open-graph"
        disabled={disabled}
        onClick={() => onOpen(id)}
      >
        {name}
      </button>
      <div
        ref={actions}
        className="absolute right-3 top-4"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setExpanded(false);
            trigger.current?.focus();
          }
        }}
      >
        <button
          ref={trigger}
          className="w-11 border-0 text-xl"
          aria-label={`Actions for ${name}`}
          disabled={disabled}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          ⋯
        </button>
        {expanded && (
          <div className="graph-actions">
            {(["Rename", "Duplicate", "Delete"] as const).map((item) => (
              <button
                key={item}
                onClick={() => {
                  setExpanded(false);
                  trigger.current?.focus();
                  setAction(item);
                }}
              >
                {item}
              </button>
            ))}
          </div>
        )}
      </div>
      {action && (
        <GraphDialog
          graph={graph}
          action={action}
          onClose={() => setAction(null)}
          onChanged={onChanged}
        />
      )}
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
