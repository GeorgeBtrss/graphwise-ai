import { useState } from "react";
import { useGraphStore } from "../stores/graphStore";
import { AddConnection } from "./AddConnection";

export function NodeConnections({
  id,
  inspectEdge,
}: {
  id: string;
  inspectEdge: (id: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const names = new Map(nodes.map((n) => [n.id, n.data.label]));
  const connected = edges.filter((e) => e.source === id || e.target === id);
  return (
    <section aria-label="Connections" className="connections">
      <h3>Connections · {connected.length}</h3>
      {adding ? (
        <AddConnection
          id={id}
          cancel={() => setAdding(false)}
          inspectEdge={inspectEdge}
        />
      ) : (
        <>
          {(["Incoming", "Outgoing"] as const).map((direction) => {
            const incoming = direction === "Incoming";
            const group = connected.filter((e) =>
              incoming ? e.target === id : e.source === id,
            );
            return (
              group.length > 0 && (
                <div key={direction}>
                  <h4>{direction}</h4>
                  {group.map((e) => (
                    <button
                      key={e.id}
                      className="connection"
                      onClick={() => inspectEdge(e.id)}
                    >
                      <span aria-hidden="true">{incoming ? "←" : "→"}</span>
                      <span>
                        {names.get(incoming ? e.source : e.target) ||
                          "Unnamed node"}
                        {typeof e.label === "string" && (
                          <small>{e.label}</small>
                        )}
                      </span>
                      <span aria-hidden="true">›</span>
                    </button>
                  ))}
                </div>
              )
            );
          })}
          <button className="w-full mt-3" onClick={() => setAdding(true)}>
            + Add connection
          </button>
        </>
      )}
    </section>
  );
}
