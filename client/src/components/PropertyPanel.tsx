import { useRef, useEffect, useSyncExternalStore, type ReactNode } from "react";

const narrow = window.matchMedia("(max-width: 950px)");
function subscribe(listener: () => void) {
  narrow.addEventListener("change", listener);
  return () => narrow.removeEventListener("change", listener);
}

export function PropertyPanel({
  title,
  close,
  children,
}: {
  title: "Node details" | "Edge details";
  close: () => void;
  children: ReactNode;
}) {
  const mobile = useSyncExternalStore(subscribe, () => narrow.matches);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, [mobile]);
  const panel = (
    <aside
      className="properties"
      aria-label={
        title === "Node details" ? "Node properties" : "Edge properties"
      }
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button aria-label={"Close " + title.toLowerCase()} onClick={close}>
          ×
        </button>
      </div>
      {children}
      <p>Use Save graph to keep your edits.</p>
    </aside>
  );
  return mobile ? (
    <dialog className="drawer" aria-label={title} ref={dialog} onCancel={close}>
      {panel}
    </dialog>
  ) : (
    panel
  );
}
