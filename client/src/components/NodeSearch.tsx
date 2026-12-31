import type { NodeLabel } from "@graphwise/shared";
import type { RefObject } from "react";

export function NodeSearch({
  query,
  setQuery,
  filters,
  setFilters,
  labels,
  count,
  field,
}: {
  query: string;
  setQuery: (value: string) => void;
  filters: string[];
  setFilters: (ids: string[]) => void;
  labels: NodeLabel[];
  count: number;
  field: RefObject<HTMLInputElement | null>;
}) {
  const active = !!query.trim() || filters.length > 0;
  return (
    <div className="node-search">
      <input
        ref={field}
        type="search"
        placeholder="Search nodes"
        aria-label="Find nodes"
        aria-keyshortcuts="Control+k Meta+k"
        title="Find nodes (Ctrl/⌘ K). Use arrow keys to browse and Enter to centre."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {!!labels.length && (
        <details>
          <summary>
            Filter by label{filters.length ? " · " + filters.length : ""}
          </summary>
          <div className="node-tags">
            {labels.map((label) => {
              const on = filters.includes(label.id);
              return (
                <button
                  key={label.id}
                  className="node-tag"
                  aria-label={"Filter by " + label.name}
                  aria-pressed={on}
                  onClick={() =>
                    setFilters(
                      on
                        ? filters.filter((id) => id !== label.id)
                        : [...filters, label.id],
                    )
                  }
                >
                  <i style={{ backgroundColor: label.color }} />
                  {label.name}
                  {on && " ✓"}
                </button>
              );
            })}
          </div>
        </details>
      )}
      {active && (
        <div className="flex items-center justify-between gap-2">
          <span aria-live="polite">
            {count === 0
              ? "No matching nodes"
              : count === 1
                ? "1 match"
                : count + " matches"}
          </span>
          <button
            onClick={() => {
              setQuery("");
              setFilters([]);
              field.current?.focus();
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
