import { useState } from "react";
import type { Folder, WorkspaceLabel } from "@graphwise/shared";
import { organizationApi } from "../../api/organization";
import { LabelColorPicker } from "./LabelColorPicker";
import { WorkspaceDialog } from "./WorkspaceDialog";

export type CollectionTarget =
  | { kind: "folders"; item?: Folder }
  | { kind: "labels"; item?: WorkspaceLabel };

export function CollectionDialog({
  target,
  onClose,
  onSaved,
}: {
  target: CollectionTarget;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { kind, item } = target;
  const noun = kind === "folders" ? "folder" : "label";
  const [name, setName] = useState(item?.name ?? "");
  const [color, setColor] = useState(
    target.kind === "labels"
      ? (target.item?.color.toLowerCase() ?? "#38bdf8")
      : "#38bdf8",
  );
  const [deleting, setDeleting] = useState(false);
  if (deleting && item)
    return (
      <WorkspaceDialog
        key="confirm"
        title={"Delete " + noun}
        destructive
        onClose={onClose}
        save={async () => {
          await organizationApi.remove(kind, item.id);
          onSaved();
        }}
      >
        <p>
          Delete “{item.name}”?{" "}
          {kind === "folders"
            ? "Its graphs will move to Unfiled."
            : "This label will be removed from all your graphs."}{" "}
          No graphs will be deleted.
        </p>
      </WorkspaceDialog>
    );
  return (
    <WorkspaceDialog
      title={(item ? "Edit " : "New ") + noun}
      onClose={onClose}
      save={async () => {
        if (!name.trim()) throw new Error("Enter a name.");
        if (kind === "folders")
          await organizationApi.saveFolder({ name }, item?.id);
        else await organizationApi.saveLabel({ name, color }, item?.id);
        onSaved();
      }}
    >
      <label className="block">
        Name
        <input
          className="mt-2 w-full"
          required
          maxLength={48}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {kind === "labels" && (
        <>
          <LabelColorPicker color={color} onChange={setColor} />
          <span className="label-chip w-fit" aria-hidden="true">
            <i className="label-dot" style={{ backgroundColor: color }} />
            {name.trim() || "Preview"}
          </span>
        </>
      )}
      {item && (
        <button
          type="button"
          className="text-rose-300"
          onClick={() => setDeleting(true)}
        >
          Delete {noun}
        </button>
      )}
    </WorkspaceDialog>
  );
}
