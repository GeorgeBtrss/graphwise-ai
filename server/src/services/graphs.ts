import {
  nodeLabelSchema,
  type GraphSaveContent,
  type GraphCreateContent,
} from "@graphwise/shared";
import { workspaceWrite } from "./organization.js";
import type { GraphRepository } from "../repositories/graphs.js";

export class GraphFormatError extends Error {
  constructor() {
    super("This graph has enhanced nodes. Reload Graphwise before editing it.");
  }
}

function editorGraph<T extends { labels: unknown[] }>(graph: T) {
  const nodeLabels = graph.labels.flatMap((item) => {
    if (
      !item ||
      typeof item !== "object" ||
      !("kind" in item) ||
      item.kind !== "node"
    )
      return [];
    return [nodeLabelSchema.strip().parse(item)];
  });
  return { ...graph, nodeLabels };
}

export class GraphNotFoundError extends Error {
  constructor() {
    super("Graph not found");
  }
}

function requireGraph<T>(graph: T | undefined): T {
  if (!graph) throw new GraphNotFoundError();
  return graph;
}

export function createGraphService(repository: GraphRepository) {
  return {
    list: (ownerId: string) => repository.list(ownerId),
    create: async (ownerId: string, content: GraphCreateContent) =>
      editorGraph(await workspaceWrite(repository.create(ownerId, content))),
    async get(ownerId: string, id: string) {
      return editorGraph(requireGraph(await repository.find(ownerId, id)));
    },
    async rename(ownerId: string, id: string, name: string) {
      return requireGraph(await repository.rename(ownerId, id, name));
    },
    async duplicate(ownerId: string, id: string, name: string) {
      return requireGraph(await repository.duplicate(ownerId, id, name));
    },
    async remove(ownerId: string, id: string) {
      requireGraph(await repository.remove(ownerId, id));
    },
    async update(ownerId: string, id: string, content: GraphSaveContent) {
      const graph = await repository.update(ownerId, id, content);
      if (
        !graph &&
        !content.nodeLabels &&
        (await repository.find(ownerId, id))?.version === 2
      )
        throw new GraphFormatError();
      return editorGraph(requireGraph(graph));
    },
  };
}
export type GraphService = ReturnType<typeof createGraphService>;
