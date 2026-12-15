import { useEffect, useRef, useState } from "react";
import type { GraphSummary } from "@graphwise/shared";
import { graphApi } from "./api/graphs";
import { GraphEditor } from "./components/GraphEditor";
import { useGraphStore } from "./stores/graphStore";

export function App() {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [editing, setEditing] = useState(false);
  const [graphs, setGraphs] = useState<GraphSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (editing) return;
    let active = true;
    setLoading(true);
    setError("");
    graphApi
      .list()
      .then((items) => {
        if (active) setGraphs(items);
      })
      .catch((error: unknown) => {
        if (active)
          setError(
            error instanceof Error ? error.message : "Could not load graphs",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editing, refresh]);
  async function open(id: string) {
    setLoading(true);
    setError("");
    try {
      const graph = await graphApi.get(id);
      if (!mounted.current) return;
      useGraphStore.getState().reset(graph);
      setEditing(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not open graph");
    } finally {
      setLoading(false);
    }
  }
  return (
    <main className="flex h-full flex-col bg-slate-950 text-slate-100">
      {editing ? (
        <GraphEditor onClose={() => setEditing(false)} />
      ) : (
        <section className="mx-auto w-full max-w-4xl space-y-6 p-8">
          <h1 className="text-3xl font-semibold">Graphwise</h1>
          <p className="text-slate-400">
            Create and explore your architecture graphs.
          </p>
          <button
            disabled={loading}
            onClick={() => {
              useGraphStore.getState().reset();
              useGraphStore.setState({ dirty: true });
              setEditing(true);
            }}
          >
            Create graph
          </button>
          {loading && <p role="status">Loading graphs…</p>}
          {error && (
            <div role="alert">
              {error}{" "}
              <button onClick={() => setRefresh((value) => value + 1)}>
                Retry
              </button>
            </div>
          )}
          {!loading && !error && graphs.length === 0 && (
            <p>No saved graphs yet.</p>
          )}
          <ul className="space-y-3">
            {graphs.map((graph) => (
              <li key={graph.id}>
                <button
                  disabled={loading}
                  className="w-full rounded border border-slate-700 p-4 text-left"
                  onClick={() => void open(graph.id)}
                >
                  {graph.name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
