import { useEffect, useRef, useState, type ReactNode } from "react";

export function WorkspaceDialog({
  title,
  children,
  onClose,
  save,
  destructive = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  save: () => Promise<unknown>;
  destructive?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          setError("");
          try {
            await save();
          } catch (reason) {
            setBusy(false);
            setError(
              reason instanceof Error ? reason.message : "Please try again.",
            );
          }
        }}
      >
        <h2 className="mb-4 text-xl font-semibold">{title}</h2>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          {children}
        </fieldset>
        {error && (
          <p className="mt-3 text-rose-300" role="alert">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button
            disabled={busy}
            className={destructive ? "danger" : "primary"}
          >
            {busy ? "Working…" : destructive ? "Delete" : "Save"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
