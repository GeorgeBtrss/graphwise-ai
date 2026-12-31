import { useState } from "react";
import { useGraphStore } from "../stores/graphStore";
import { AddConnection } from "./AddConnection";

export function NodeConnections({
  jump,
  id,
  inspectEdge,
}: {
  jump: (id: string) => void;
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
                  {group.map((e) => {
                    const neighbor = incoming ? e.source : e.target;
                    const name = names.get(neighbor) || "Unnamed node";
                    return (
                      <div key={e.id} className="flex items-center gap-1">
                        <button
                          className="connection"
                          onClick={() => inspectEdge(e.id)}
                        >
                          <span aria-hidden="true">{incoming ? "←" : "→"}</span>
                          <span>
                            {name}
                            {typeof e.label === "string" && (
                              <small>{e.label}</small>
                            )}
                          </span>
                          <span aria-hidden="true">›</span>
                        </button>
                        <button
                          className="jump"
                          aria-label={"Go to connected node " + name}
                          onClick={() => jump(neighbor)}
                          title="Centre on connected node"
                        >
                          ◎
                        </button>
                      </div>
                    );
                  })}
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
