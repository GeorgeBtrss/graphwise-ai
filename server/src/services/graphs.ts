import type { GraphSaveContent } from "@graphwise/shared";
import type { GraphRepository } from "../repositories/graphs.js";

export class GraphNotFoundError extends Error {
  constructor() {
    super("Graph not found");
  }
}

export function createGraphService(repository: GraphRepository) {
  return {
    list: (ownerId: string) => repository.list(ownerId),
    create: (ownerId: string, content: GraphSaveContent) =>
      repository.create(ownerId, content),
    async get(ownerId: string, id: string) {
      const graph = await repository.find(ownerId, id);
      if (!graph) throw new GraphNotFoundError();
      return graph;
    },
    async update(ownerId: string, id: string, content: GraphSaveContent) {
      const graph = await repository.update(ownerId, id, content);
      if (!graph) throw new GraphNotFoundError();
      return graph;
    },
  };
}
export type GraphService = ReturnType<typeof createGraphService>;
