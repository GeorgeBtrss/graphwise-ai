import { useState } from "react";
import type { GraphSummary } from "@graphwise/shared";
import { GraphCard } from "./GraphCard";
import "./workspace.css";

type Props = {
  graphs: GraphSummary[];
  loading: boolean;
  error: string;
  onCreate: () => void;
  onOpen: (id: string) => void;
  onRefresh: () => void;
};

export function GraphWorkspace({
  graphs,
  loading,
  error,
  onCreate,
  onOpen,
  onRefresh,
}: Props) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("updated");
  const term = search.trim().toLowerCase();
  const matches = graphs
    .filter((g) => g.name.toLowerCase().includes(term))
    .sort((a, b) => {
      if (sort === "name")
        return a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: "base",
        });
      if (sort === "created") return b.createdAt.localeCompare(a.createdAt);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  return (
    <section className="workspace">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          My graphs
        </h1>
        <button className="primary" disabled={loading} onClick={onCreate}>
          <span aria-hidden="true">＋ </span>Create graph
        </button>
      </div>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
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
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select
          aria-label="Sort graphs"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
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
              : (term ? matches.length + " of " : "") +
                graphs.length +
                (graphs.length === 1 ? " graph" : " graphs")}
          </p>
          {!loading && !matches.length && (
            <div className="rounded-2xl border border-dashed border-slate-700 px-4 py-16 text-center">
              <h2 className="mb-3 text-xl font-semibold">
                {term ? "No matching graphs" : "No saved graphs yet."}
              </h2>
              {term ? (
                <button onClick={() => setSearch("")}>Clear search</button>
              ) : (
                <p className="text-slate-400">
                  Create a graph and save it to see it here.
                </p>
              )}
            </div>
          )}
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {matches.map((graph) => (
              <GraphCard
                key={graph.id}
                graph={graph}
                disabled={loading}
                onOpen={onOpen}
                onChanged={(name) => {
                  if (name && !name.toLowerCase().includes(term)) setSearch("");
                  onRefresh();
                }}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
