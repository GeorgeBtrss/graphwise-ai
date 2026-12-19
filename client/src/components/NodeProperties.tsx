import { useEffect, useRef, useSyncExternalStore } from "react";
import type { GraphNodeData } from "@graphwise/shared";
import { useGraphStore } from "../stores/graphStore";
import { NodeLabels } from "./NodeLabels";

const narrow = window.matchMedia("(max-width: 950px)");
function subscribe(listener: () => void) {
  narrow.addEventListener("change", listener);
  return () => narrow.removeEventListener("change", listener);
}

export function NodeProperties({
  id,
  data,
  close,
}: {
  id: string;
  data: GraphNodeData;
  close: () => void;
}) {
  const mobile = useSyncExternalStore(subscribe, () => narrow.matches);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, [mobile]);
  const details = data.details ?? [];
  function change(patch: Partial<GraphNodeData>) {
    const state = useGraphStore.getState();
    if (!state.expanded.has(id)) state.setExpanded([...state.expanded, id]);
    state.changeNode(id, patch);
  }
  function move(index: number, offset: number) {
    const next = [...details];
    const [item] = next.splice(index, 1);
    if (item) {
      next.splice(index + offset, 0, item);
      change({ details: next });
    }
  }
  const group = {
    onFocus: () => useGraphStore.getState().beginGroup(),
    onBlur: () => useGraphStore.getState().endGroup(),
  };
  const panel = (
    <aside className="properties" aria-label="Node properties">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Node details</h2>
        <button aria-label="Close node details" onClick={close}>
          ×
        </button>
      </div>
      <label>
        Node name
        <input
          {...group}
          value={data.label}
          maxLength={200}
          onChange={(e) => change({ label: e.target.value })}
        />
      </label>
      <NodeLabels id={id} ids={data.labelIds ?? []} />
      <label>
        Description
        <textarea
          {...group}
          rows={3}
          maxLength={500}
          placeholder="What does this node do?"
          value={data.description ?? ""}
          onChange={(e) => change({ description: e.target.value })}
        />
      </label>
      <h3>Details · {details.length}/20</h3>
      {details.map((d, i) => (
        <div key={d.id} className="detail-row">
          <input
            {...group}
            aria-label={"Detail " + (i + 1)}
            value={d.text}
            placeholder="Enter a detail"
            maxLength={160}
            onChange={(e) =>
              change({
                details: details.map((item) =>
                  item.id === d.id ? { ...item, text: e.target.value } : item,
                ),
              })
            }
          />
          <button
            aria-label={"Move detail " + (i + 1) + " up"}
            disabled={!i}
            onClick={() => move(i, -1)}
          >
            ↑
          </button>
          <button
            aria-label={"Move detail " + (i + 1) + " down"}
            disabled={i === details.length - 1}
            onClick={() => move(i, 1)}
          >
            ↓
          </button>
          <button
            aria-label={"Remove detail " + (i + 1)}
            onClick={() =>
              change({ details: details.filter((item) => item.id !== d.id) })
            }
          >
            ×
          </button>
        </div>
      ))}
      <button
        className="w-full text-sky-300"
        disabled={details.length >= 20}
        onClick={(e) => {
          const parent = e.currentTarget.parentElement;
          change({
            details: [...details, { id: crypto.randomUUID(), text: "" }],
          });
          requestAnimationFrame(() =>
            parent
              ?.querySelector<HTMLInputElement>(
                ".detail-row:last-of-type input",
              )
              ?.focus(),
          );
        }}
      >
        + Add detail
      </button>
      <p>Use Save graph to keep your edits.</p>
    </aside>
  );
  return mobile ? (
    <dialog
      className="drawer"
      aria-label="Node details"
      ref={dialog}
      onCancel={close}
    >
      {panel}
    </dialog>
  ) : (
    panel
  );
}
