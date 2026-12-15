import { useEffect, useRef, useState } from "react";
import type { GraphSummary } from "@graphwise/shared";
import { graphApi } from "./api/graphs";
import { GraphEditor } from "./components/GraphEditor";
import { GraphWorkspace } from "./components/workspace/GraphWorkspace";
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
    <main className="flex min-h-0 flex-1 flex-col overflow-auto bg-slate-950 text-slate-100">
      {editing ? (
        <GraphEditor onClose={() => setEditing(false)} />
      ) : (
        <GraphWorkspace
          graphs={graphs}
          loading={loading}
          error={error}
          onOpen={open}
          onRefresh={() => setRefresh((value) => value + 1)}
          onCreate={() => {
            useGraphStore.getState().reset();
            useGraphStore.setState({ dirty: true });
            setEditing(true);
          }}
        />
      )}
    </main>
  );
}
