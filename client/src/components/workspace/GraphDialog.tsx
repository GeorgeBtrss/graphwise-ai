import { useEffect, useRef, useState, type FormEvent } from "react";
import { graphNameSchema, type GraphSummary } from "@graphwise/shared";
import { graphApi } from "../../api/graphs";

export type GraphAction = "Rename" | "Duplicate" | "Delete";

export function GraphDialog({
  graph,
  action,
  onClose,
  onChanged,
}: {
  graph: GraphSummary;
  action: GraphAction;
  onClose: () => void;
  onChanged: (name?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(() =>
    action === "Duplicate"
      ? ("Copy of " + graph.name).slice(0, 120).replace(/[\uD800-\uDBFF]$/, "")
      : graph.name,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const deleting = action === "Delete";
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    field.current?.select();
    return () => element.close();
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const parsed = graphNameSchema.safeParse({ name });
    if (!deleting && !parsed.success) {
      setError("Enter a name between 1 and 120 characters.");
      field.current?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (deleting) await graphApi.remove(graph.id);
      else if (action === "Rename") await graphApi.rename(graph.id, name);
      else await graphApi.duplicate(graph.id, name);
      onClose();
      onChanged(deleting ? undefined : name.trim());
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Graph action failed. Try again.",
      );
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="graph-action"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit}>
        <h2 id="graph-action" className="mb-4 text-xl font-semibold">
          {action} graph
        </h2>
        {deleting ? (
          <p>
            Delete <strong>“{graph.name}”</strong>? This permanently removes the
            graph and cannot be undone.
          </p>
        ) : (
          <label>
            Graph name
            <input
              className="mt-2 w-full"
              ref={field}
              maxLength={120}
              required
              disabled={busy}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="mt-3 text-rose-300">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className={deleting ? "danger" : "primary"} disabled={busy}>
            {busy ? "Working…" : action}
          </button>
        </div>
      </form>
    </dialog>
  );
}
