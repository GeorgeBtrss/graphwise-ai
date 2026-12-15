import type { GraphSaveContent, GraphCreateContent } from "@graphwise/shared";
import { workspaceWrite } from "./organization.js";
import type { GraphRepository } from "../repositories/graphs.js";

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
    create: (ownerId: string, content: GraphCreateContent) =>
      workspaceWrite(repository.create(ownerId, content)),
    async get(ownerId: string, id: string) {
      return requireGraph(await repository.find(ownerId, id));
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
      return requireGraph(await repository.update(ownerId, id, content));
    },
  };
}
export type GraphService = ReturnType<typeof createGraphService>;
