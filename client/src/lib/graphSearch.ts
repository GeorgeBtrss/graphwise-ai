import type { GraphNodeData, NodeLabel } from "@graphwise/shared";
import type { Node } from "@xyflow/react";

export function searchNodes(
  nodes: Node<GraphNodeData>[],
  labels: NodeLabel[],
  query: string,
  filters: string[],
) {
  const term = query.trim().toLowerCase();
  const names = new Map(labels.map((label) => [label.id, label.name]));
  const active = new Set(filters.filter((id) => names.has(id)));
  if (!term && !active.size) return nodes;
  const contains = (text?: string) => text?.toLowerCase().includes(term);
  return nodes.filter(({ data }) => {
    const ids = data.labelIds ?? [];
    if (active.size && !ids.some((id) => active.has(id))) return false;
    return (
      !term ||
      contains(data.label) ||
      contains(data.description) ||
      data.details?.some((point) => contains(point.text)) ||
      ids.some((id) => contains(names.get(id)))
    );
  });
}
