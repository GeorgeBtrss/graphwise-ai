import type {
  FolderInput,
  LabelInput,
  OrganizationPatch,
} from "@graphwise/shared";
import type { OrganizationRepository } from "../repositories/organization.js";

export class WorkspaceNotFoundError extends Error {
  constructor() {
    super("Graph, folder or label not found");
  }
}
export class WorkspaceConflictError extends Error {
  constructor() {
    super("That name is already in use. Choose another name.");
  }
}

// Drizzle wraps PostgreSQL constraint failures in a query error.
export async function workspaceWrite<T>(
  write: Promise<T | undefined>,
): Promise<T> {
  try {
    const row = await write;
    if (!row) throw new WorkspaceNotFoundError();
    return row;
  } catch (error) {
    const cause = error instanceof Error && error.cause ? error.cause : error;
    if (cause && typeof cause === "object" && "code" in cause) {
      if (cause.code === "23503") throw new WorkspaceNotFoundError();
      if (cause.code === "23505") throw new WorkspaceConflictError();
    }
    throw error;
  }
}
export function createOrganizationService(repo: OrganizationRepository) {
  return {
    folders: repo.folders,
    labels: repo.labels,
    saveFolder: (owner: string, input: FolderInput, id?: string) =>
      workspaceWrite(repo.saveFolder(owner, input, id)),
    saveLabel: (owner: string, input: LabelInput, id?: string) =>
      workspaceWrite(repo.saveLabel(owner, input, id)),
    deleteFolder: (owner: string, id: string) =>
      workspaceWrite(repo.deleteFolder(owner, id)),
    deleteLabel: (owner: string, id: string) =>
      workspaceWrite(repo.deleteLabel(owner, id)),
    organize: (owner: string, id: string, input: OrganizationPatch) =>
      workspaceWrite(repo.organize(owner, id, input)),
  };
}
export type OrganizationService = ReturnType<typeof createOrganizationService>;
