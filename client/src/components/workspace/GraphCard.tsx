import type { GraphSummary, Folder, WorkspaceLabel } from "@graphwise/shared";
import { OrganizeDialog } from "./OrganizeDialog";
import { organizationApi } from "../../api/organization";
import { useEffect, useRef, useState } from "react";
import { GraphDialog, type GraphAction } from "./GraphDialog";

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export function GraphCard({
  graph,
  folders,
  labels,
  onLabel,
  disabled,
  onOpen,
  onChanged,
}: {
  graph: GraphSummary;
  folders: Folder[];
  labels: WorkspaceLabel[];
  onLabel: (id: string) => void;
  disabled: boolean;
  onOpen: (id: string) => void;
  onChanged: (name?: string, copy?: boolean) => void;
}) {
  const { id, name, nodeCount, edgeCount, updatedAt } = graph;
  const [expanded, setExpanded] = useState(false);
  const [action, setAction] = useState<GraphAction | "Organize" | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  async function favorite() {
    setSaving(true);
    setProblem("");
    try {
      await organizationApi.organize(id, { isFavorite: !graph.isFavorite });
      onChanged();
    } catch {
      setProblem("Could not update favorite. Try again.");
    } finally {
      setSaving(false);
    }
  }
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
        className="absolute right-3 top-4 flex"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setExpanded(false);
            trigger.current?.focus();
          }
        }}
      >
        <button
          className="favorite"
          aria-label={"Favorite " + name}
          aria-pressed={graph.isFavorite}
          disabled={disabled || saving}
          onClick={favorite}
        >
          {graph.isFavorite ? "★" : "☆"}
        </button>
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
            {(["Organize", "Rename", "Duplicate", "Delete"] as const).map(
              (item) => (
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
              ),
            )}
          </div>
        )}
      </div>
      {problem && <p role="alert">{problem}</p>}
      {action === "Organize" ? (
        <OrganizeDialog
          graph={graph}
          folders={folders}
          labels={labels}
          onClose={() => setAction(null)}
          onSaved={() => {
            setAction(null);
            onChanged();
          }}
        />
      ) : (
        action && (
          <GraphDialog
            graph={graph}
            action={action}
            onClose={() => setAction(null)}
            onChanged={(name) => onChanged(name, action === "Duplicate")}
          />
        )
      )}
      <p className="my-4 text-sm text-slate-300">
        {nodeCount} {nodeCount === 1 ? "node" : "nodes"}{" "}
        <span className="mx-1 text-sky-400">·</span> {edgeCount}{" "}
        {edgeCount === 1 ? "edge" : "edges"}
      </p>
      <div className="mb-3 flex flex-wrap gap-1">
        {labels
          .filter((l) => graph.labelIds.includes(l.id))
          .map((l) => (
            <button
              className="label-chip"
              key={l.id}
              aria-label={"Filter by " + l.name}
              onClick={() => onLabel(l.id)}
            >
              <i className="label-dot" style={{ backgroundColor: l.color }} />
              {l.name}
            </button>
          ))}
      </div>
      <p className="mt-auto border-t border-slate-700/70 pt-3 text-xs text-slate-400">
        <span className="block break-words">
          {folders.find((f) => f.id === graph.folderId)?.name ?? "Unfiled"}
        </span>
        Edited{" "}
        <time dateTime={updatedAt}>
          {dateFormat.format(new Date(updatedAt))}
        </time>
      </p>
    </li>
  );
}
