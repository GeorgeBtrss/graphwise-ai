import type { Folder, WorkspaceLabel } from "@graphwise/shared";
import { WorkspaceSidebar } from "./WorkspaceSidebar";
import { visibleGraphs, initialView, type WorkspaceView } from "./view";
import type { GraphSummary } from "@graphwise/shared";
import { GraphCard } from "./GraphCard";
import "./workspace.css";

type Props = {
  graphs: GraphSummary[];
  folders: Folder[];
  labels: WorkspaceLabel[];
  view: WorkspaceView;
  setView: (value: WorkspaceView) => void;
  loading: boolean;
  error: string;
  onCreate: () => void;
  onOpen: (id: string) => void;
  onRefresh: () => void;
};

export function GraphWorkspace({
  graphs,
  folders,
  labels,
  view,
  setView,
  loading,
  error,
  onCreate,
  onOpen,
  onRefresh,
}: Props) {
  const { search, sort } = view;
  const update = (patch: Partial<WorkspaceView>) =>
    setView({ ...view, ...patch });
  const term = search.trim().toLowerCase();
  const matches = visibleGraphs(graphs, view);
  const filtered = Boolean(view.label || view.folder || view.scope !== "all");
  const title =
    folders.find((f) => f.id === view.folder)?.name ??
    (view.scope === "favorites"
      ? "Favorites"
      : view.scope === "unfiled"
        ? "Unfiled"
        : "My graphs");
  return (
    <section className="workspace">
      <WorkspaceSidebar
        folders={folders}
        labels={labels}
        view={view}
        graphs={graphs}
        update={update}
        onRefresh={onRefresh}
        disabled={loading}
      />
      <div className="workspace-body min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {title}
          </h1>
          <button className="primary" disabled={loading} onClick={onCreate}>
            <span aria-hidden="true">＋ </span>Create graph
          </button>
        </div>
        <div className="filters mt-6 grid gap-3">
          <label className="relative min-w-0 sm:flex-[1_1_12rem]">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="absolute top-3 left-4 size-5 text-slate-400"
            >
              <circle cx="10" cy="10" r="7" />
              <path d="m15 15 6 6" />
            </svg>
            <input
              type="search"
              className="w-full"
              aria-label="Search graphs"
              placeholder="Search graphs"
              value={search}
              onChange={(e) => update({ search: e.target.value })}
            />
          </label>
          <select
            aria-label="Filter by label"
            className="max-w-full sm:max-w-40"
            value={view.label}
            onChange={(e) => update({ label: e.target.value })}
          >
            <option value="">All labels</option>
            {labels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort graphs"
            value={sort}
            onChange={(e) => update({ sort: e.target.value })}
          >
            <option value="updated">Last modified</option>
            <option value="name">Name A–Z</option>
            <option value="created">Newest created</option>
          </select>
        </div>
        {error ? (
          <div role="alert" className="mt-6">
            {error} <button onClick={onRefresh}>Retry</button>
          </div>
        ) : (
          <>
            <p role="status" className="my-4 text-sm text-slate-400">
              {loading
                ? "Loading graphs…"
                : (term || filtered ? matches.length + " of " : "") +
                  graphs.length +
                  (graphs.length === 1 ? " graph" : " graphs")}
            </p>
            {loading && !graphs.length && (
              <div aria-hidden="true" className="card-grid">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="skeleton" />
                ))}
              </div>
            )}
            {!loading && !matches.length && (
              <div className="rounded-2xl border border-dashed border-slate-700 px-4 py-16 text-center">
                <h2 className="mb-3 text-xl font-semibold">
                  {term || filtered
                    ? "No matching graphs"
                    : "No saved graphs yet."}
                </h2>
                {term || filtered ? (
                  <button onClick={() => setView({ ...initialView, sort })}>
                    {filtered ? "Reset filters" : "Clear search"}
                  </button>
                ) : (
                  <p className="text-slate-400">
                    Create a graph and save it to see it here.
                  </p>
                )}
              </div>
            )}
            {[true, false].map((pinned) => {
              const group = matches.filter(
                (g) => Boolean(g.pinnedAt) === pinned,
              );
              if (!group.length) return null;
              return (
                <section key={String(pinned)} className="mb-6">
                  {(pinned || matches.some((g) => g.pinnedAt)) && (
                    <h2 className="mb-3 font-semibold">
                      {pinned ? "Pinned" : "Other graphs"}
                    </h2>
                  )}
                  <ul className="card-grid">
                    {group.map((graph) => (
                      <GraphCard
                        key={graph.id}
                        graph={graph}
                        folders={folders}
                        labels={labels}
                        onLabel={(label) => update({ label })}
                        disabled={loading}
                        onOpen={onOpen}
                        onChanged={(name, copy) => {
                          if (copy && filtered)
                            setView({ ...initialView, sort });
                          else if (name && !name.toLowerCase().includes(term))
                            update({ search: "" });
                          onRefresh();
                        }}
                      />
                    ))}
                  </ul>
                </section>
              );
            })}
          </>
        )}
      </div>
    </section>
  );
}
