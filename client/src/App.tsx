import { useEffect, useRef, useState } from "react";
import type { GraphSummary } from "@graphwise/shared";
import { graphApi } from "./api/graphs";
import { organizationApi } from "./api/organization";
import type { Folder, WorkspaceLabel } from "@graphwise/shared";
import { initialView } from "./components/workspace/view";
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
  const [view, setView] = useState(initialView);
  const [destination, setDestination] = useState<string>();
  const [folders, setFolders] = useState<Folder[]>([]);
  const [labels, setLabels] = useState<WorkspaceLabel[]>([]);
  const [graphs, setGraphs] = useState<GraphSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (editing) return;
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      graphApi.list(),
      organizationApi.folders(),
      organizationApi.labels(),
    ])
      .then(([items, groups, tags]) => {
        if (!active) return;
        setGraphs(items);
        setFolders(groups);
        setLabels(tags);
        setView((prev) => ({
          ...prev,
          folder:
            prev.folder && groups.some((f) => f.id === prev.folder)
              ? prev.folder
              : undefined,
          label: tags.some((l) => l.id === prev.label) ? prev.label : "",
        }));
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
      setDestination(undefined);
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
        <GraphEditor folderId={destination} onClose={() => setEditing(false)} />
      ) : (
        <GraphWorkspace
          graphs={graphs}
          folders={folders}
          labels={labels}
          view={view}
          setView={setView}
          loading={loading}
          error={error}
          onOpen={open}
          onRefresh={() => setRefresh((value) => value + 1)}
          onCreate={() => {
            setDestination(view.folder);
            useGraphStore.getState().reset();
            useGraphStore.setState({ dirty: true });
            setEditing(true);
          }}
        />
      )}
    </main>
  );
}
