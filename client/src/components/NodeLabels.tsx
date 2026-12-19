import { useState } from "react";
import { nodeLabelSchema, type NodeLabel } from "@graphwise/shared";
import { useGraphStore } from "../stores/graphStore";
import { LabelColorPicker } from "./workspace/LabelColorPicker";

export function NodeLabels({ id, ids }: { id: string; ids: string[] }) {
  const labels = useGraphStore((s) => s.nodeLabels);
  const [draft, setDraft] = useState<NodeLabel | null>(null);
  const [error, setError] = useState("");
  function open(label: NodeLabel | null) {
    setDraft(label);
    setError("");
  }
  function assign(next: string[]) {
    useGraphStore.getState().changeNode(id, { labelIds: next });
  }
  return (
    <section aria-label="Node labels">
      <h3>Node labels · {ids.length}/8</h3>
      {labels.map((l) => {
        const on = ids.includes(l.id);
        return (
          <div className="flex gap-1 mb-1" key={l.id}>
            <button
              className="node-tag flex-1"
              aria-label={"Assign " + l.name}
              aria-pressed={on}
              disabled={!on && ids.length >= 8}
              onClick={() =>
                assign(on ? ids.filter((v) => v !== l.id) : [...ids, l.id])
              }
            >
              <i style={{ backgroundColor: l.color }} />
              {l.name}
              {on && <span className="ml-auto">✓</span>}
            </button>
            <button
              aria-label={"Edit node label " + l.name}
              onClick={() => open(l)}
            >
              ⋯
            </button>
          </div>
        );
      })}
      {!draft ? (
        <button
          className="text-sky-300"
          disabled={labels.length >= 50 || ids.length >= 8}
          onClick={() => open({ id: "", name: "", color: "#38bdf8" })}
        >
          + New node label
        </button>
      ) : (
        <form
          className="space-y-3 mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            const result = nodeLabelSchema.safeParse({
              ...draft,
              id: draft.id || crypto.randomUUID(),
            });
            if (!result.success) {
              setError("Give this label a name.");
              return;
            }
            const label = result.data;
            if (
              labels.some(
                (l) =>
                  l.id !== label.id &&
                  l.name.toLowerCase() === label.name.toLowerCase(),
              )
            ) {
              setError("That name is already used in this graph.");
              return;
            }
            const state = useGraphStore.getState();
            if (draft.id) {
              state.edit({
                nodeLabels: labels.map((l) => (l.id === draft.id ? label : l)),
              });
            } else {
              state.edit({
                nodeLabels: [...labels, label],
                nodes: state.nodes.map((n) =>
                  n.id === id && ids.length < 8
                    ? {
                        ...n,
                        data: { ...n.data, labelIds: [...ids, label.id] },
                      }
                    : n,
                ),
              });
            }
            open(null);
          }}
        >
          <label>
            Label name
            <input
              autoFocus
              maxLength={48}
              required
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <LabelColorPicker
            color={draft.color}
            onChange={(color) => setDraft({ ...draft, color })}
          />
          {draft.id && (
            <>
              <p>Changes apply to every use in this graph.</p>
              <button
                className="text-rose-300"
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      "Remove " +
                        draft.name +
                        " from this graph and all its nodes?",
                    )
                  ) {
                    useGraphStore.getState().removeLabel(draft.id);
                    open(null);
                  }
                }}
              >
                Delete node label
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => open(null)}>
              Cancel
            </button>
            <button className="primary">Apply label</button>
          </div>
        </form>
      )}
    </section>
  );
}
