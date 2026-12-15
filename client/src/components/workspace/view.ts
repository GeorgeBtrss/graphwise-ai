import type { GraphSummary } from "@graphwise/shared";
export type WorkspaceView = {
  scope: "all" | "favorites" | "unfiled";
  folder?: string;
  label: string;
  search: string;
  sort: string;
};
export const initialView: WorkspaceView = {
  scope: "all",
  label: "",
  search: "",
  sort: "updated",
};
export function visibleGraphs(graphs: GraphSummary[], view: WorkspaceView) {
  const term = view.search.trim().toLowerCase();
  return graphs
    .filter(
      (g) =>
        (!view.folder || view.folder === g.folderId) &&
        (view.scope !== "favorites" || g.isFavorite) &&
        (view.scope !== "unfiled" || !g.folderId) &&
        (!view.label || g.labelIds.includes(view.label)) &&
        g.name.toLowerCase().includes(term),
    )
    .sort((a, b) => {
      if (view.sort === "name")
        return a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: "base",
        });
      if (view.sort === "created")
        return b.createdAt.localeCompare(a.createdAt);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}
