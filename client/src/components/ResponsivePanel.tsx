import { useRef, useSyncExternalStore, type ReactNode } from "react";

const narrow = window.matchMedia("(max-width: 950px)");
function subscribe(listener: () => void) {
  narrow.addEventListener("change", listener);
  return () => narrow.removeEventListener("change", listener);
}

export function ResponsivePanel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const compact = useSyncExternalStore(subscribe, () => narrow.matches);
  const drawer = useRef<HTMLDialogElement>(null);
  if (!compact) return <>{children}</>;
  return (
    <>
      <button
        className="panel-trigger"
        aria-haspopup="dialog"
        onClick={() => drawer.current?.showModal()}
      >
        <span aria-hidden="true">☰</span> {title}
      </button>
      <dialog className="drawer" aria-label={title} ref={drawer}>
        <div className="flex items-center justify-between mb-3">
          <strong>{title}</strong>
          <button
            aria-label={"Close " + title}
            onClick={() => drawer.current?.close()}
          >
            ×
          </button>
        </div>
        {children}
      </dialog>
    </>
  );
}
