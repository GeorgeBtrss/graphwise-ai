import { useState } from "react";
import type { Folder, GraphSummary, WorkspaceLabel } from "@graphwise/shared";
import { CollectionDialog, type CollectionTarget } from "./CollectionDialog";
import type { WorkspaceView } from "./view";
import { ResponsivePanel } from "../ResponsivePanel";

export function WorkspaceSidebar({
  folders,
  labels,
  view,
  update,
  graphs,
  onRefresh,
  disabled,
}: {
  folders: Folder[];
  labels: WorkspaceLabel[];
  view: WorkspaceView;
  update: (patch: Partial<WorkspaceView>) => void;
  graphs: GraphSummary[];
  onRefresh: () => void;
  disabled: boolean;
}) {
  const [target, setTarget] = useState<CollectionTarget | null>(null);
  const counts = new Map<string, number>();
  for (const graph of graphs) {
    const key = graph.folderId ?? "unfiled";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return (
    <ResponsivePanel title="Workspace">
      <nav aria-label="Workspace" className="workspace-nav">
        {(
          [
            ["all", "All graphs", graphs.length],
            [
              "favorites",
              "Favorites",
              graphs.filter((g) => g.isFavorite).length,
            ],
            ["unfiled", "Unfiled", counts.get("unfiled") ?? 0],
          ] as const
        ).map(([scope, title, count]) => (
          <button
            key={scope}
            aria-pressed={!view.folder && view.scope === scope}
            onClick={(e) => {
              update({ scope, folder: undefined });
              e.currentTarget.closest("dialog")?.close();
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
            >
              <path
                d={
                  {
                    all: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
                    favorites: "M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z",
                    unfiled: "M3 14l3-10h12l3 10v6H3z M3 14h6l1 2h4l1-2h6",
                  }[scope]
                }
              />
            </svg>
            {title}
            <small aria-hidden="true">{count}</small>
          </button>
        ))}
        <h2>Folders</h2>
        {folders.map((f) => (
          <div key={f.id}>
            <button
              aria-pressed={view.folder === f.id}
              onClick={(e) => {
                update({ folder: f.id, scope: "all" });
                e.currentTarget.closest("dialog")?.close();
              }}
            >
              <i className="folder-icon" aria-hidden="true" />
              <span>{f.name}</span>
              <small aria-hidden="true">{counts.get(f.id) ?? 0}</small>
            </button>
            <button
              disabled={disabled}
              aria-label={"Edit folder " + f.name}
              onClick={() => setTarget({ kind: "folders", item: f })}
            >
              ⋯
            </button>
          </div>
        ))}
        <button
          disabled={disabled}
          onClick={() => setTarget({ kind: "folders" })}
        >
          + New folder
        </button>
        <h2>Labels</h2>
        {labels.map((l) => (
          <div key={l.id}>
            <button
              aria-pressed={view.label === l.id}
              onClick={(e) => {
                update({ label: view.label === l.id ? "" : l.id });
                e.currentTarget.closest("dialog")?.close();
              }}
            >
              <i className="label-dot" style={{ backgroundColor: l.color }} />
              <span>{l.name}</span>
            </button>
            <button
              disabled={disabled}
              aria-label={"Edit label " + l.name}
              onClick={() => setTarget({ kind: "labels", item: l })}
            >
              ⋯
            </button>
          </div>
        ))}
        <button
          disabled={disabled}
          onClick={() => setTarget({ kind: "labels" })}
        >
          + New label
        </button>
        {target && (
          <CollectionDialog
            target={target}
            onClose={() => setTarget(null)}
            onSaved={() => {
              setTarget(null);
              onRefresh();
            }}
          />
        )}
      </nav>
    </ResponsivePanel>
  );
}
