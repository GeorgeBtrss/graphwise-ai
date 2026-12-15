import { useState } from "react";
import type {
  Folder,
  GraphSummary,
  WorkspaceLabel,
  OrganizationPatch,
} from "@graphwise/shared";
import { organizationApi } from "../../api/organization";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function OrganizeDialog({
  graph,
  folders,
  labels,
  onClose,
  onSaved,
}: {
  graph: GraphSummary;
  folders: Folder[];
  labels: WorkspaceLabel[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [folder, setFolder] = useState(graph.folderId ?? "");
  const [selected, setSelected] = useState(graph.labelIds);
  const [pin, setPin] = useState(Boolean(graph.pinnedAt));
  return (
    <WorkspaceDialog
      title={"Organize " + graph.name}
      onClose={onClose}
      save={async () => {
        const patch: OrganizationPatch = {};
        if (folder !== (graph.folderId ?? "")) patch.folderId = folder || null;
        if (selected !== graph.labelIds) patch.labelIds = selected;
        if (pin !== Boolean(graph.pinnedAt)) patch.pinned = pin;
        if (Object.keys(patch).length)
          await organizationApi.organize(graph.id, patch);
        onSaved();
      }}
    >
      <label className="block">
        Move to
        <select
          className="mt-2 w-full"
          value={folder}
          onChange={(e) => setFolder(e.target.value)}
        >
          <option value="">Unfiled</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Labels</legend>
        {!labels.length && (
          <p className="text-sm text-slate-400">
            Create a label in the sidebar to assign it here.
          </p>
        )}
        {labels.map((l) => (
          <label key={l.id} className="flex items-center gap-2 py-2">
            <input
              type="checkbox"
              checked={selected.includes(l.id)}
              onChange={(e) =>
                setSelected(
                  e.target.checked
                    ? [...selected, l.id]
                    : selected.filter((id) => id !== l.id),
                )
              }
            />
            <i className="label-dot" style={{ backgroundColor: l.color }} />
            {l.name}
          </label>
        ))}
      </fieldset>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={pin}
          onChange={(e) => setPin(e.target.checked)}
        />
        Pin to top
      </label>
    </WorkspaceDialog>
  );
}
