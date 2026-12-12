import type { GraphSaveContent } from "@graphwise/shared";
import type { GraphRepository } from "../repositories/graphs.js";

export class GraphNotFoundError extends Error {
  constructor() {
    super("Graph not found");
  }
}

export function createGraphService(repository: GraphRepository) {
  return {
    list: () => repository.list(),
    create: (content: GraphSaveContent) => repository.create(content),
    async get(id: string) {
      const graph = await repository.find(id);
      if (!graph) throw new GraphNotFoundError();
      return graph;
    },
    async update(id: string, content: GraphSaveContent) {
      const graph = await repository.update(id, content);
      if (!graph) throw new GraphNotFoundError();
      return graph;
    },
  };
}
export type GraphService = ReturnType<typeof createGraphService>;
