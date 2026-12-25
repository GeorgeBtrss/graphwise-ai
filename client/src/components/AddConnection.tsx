import { useState } from "react";
import { canConnect, useGraphStore } from "../stores/graphStore";

export function AddConnection({
  id,
  cancel,
  inspectEdge,
}: {
  id: string;
  cancel: () => void;
  inspectEdge: (id: string) => void;
}) {
  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const [from, setFrom] = useState(id);
  const [target, setTarget] = useState("");
  const [query, setQuery] = useState("");
  const [label, setLabel] = useState("");
  const available = nodes.filter((n) =>
    canConnect({ nodes, edges }, from, n.id),
  );
  const matches = available.filter((n) =>
    n.data.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const title = (n: (typeof nodes)[number]) =>
    (n.data.label || "Unnamed node") + " · " + (nodes.indexOf(n) + 1);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!matches.some((n) => n.id === target)) return;
        const edge = useGraphStore.getState().connect(from, target, label);
        if (edge) inspectEdge(edge);
      }}
    >
      <label>
        From
        <select
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            setTarget("");
            setQuery("");
          }}
        >
          {nodes.map((n) => (
            <option key={n.id} value={n.id}>
              {title(n)}
            </option>
          ))}
        </select>
      </label>
      <label>
        To
        <input
          type="search"
          autoFocus
          placeholder="Search nodes"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setTarget("");
          }}
        />
      </label>
      <div className="connection-options">
        {matches.map((n) => (
          <button
            type="button"
            className="connection"
            aria-pressed={target === n.id}
            key={n.id}
            onClick={() => setTarget(n.id)}
          >
            <span aria-hidden="true">{target === n.id ? "●" : "○"}</span>
            <span>{title(n)}</span>
          </button>
        ))}
        {!matches.length && (
          <p role="status">
            {edges.length >= 2000
              ? "Edge limit reached."
              : available.length
                ? "No matching nodes."
                : "No available nodes. Add another node to connect."}
          </p>
        )}
      </div>
      <label>
        Connection name (optional)
        <input
          value={label}
          maxLength={80}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="e.g. HTTPS"
        />
      </label>
      <div className="flex justify-between mt-4">
        <button type="button" onClick={cancel}>
          Cancel
        </button>
        <button
          type="submit"
          className="primary"
          disabled={!matches.some((n) => n.id === target)}
        >
          Connect
        </button>
      </div>
    </form>
  );
}
