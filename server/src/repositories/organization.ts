import { and, asc, eq, sql } from "drizzle-orm";
import type {
  FolderInput,
  LabelInput,
  OrganizationPatch,
} from "@graphwise/shared";
import type { createDb } from "../db/client.js";
import {
  folders,
  workspaceLabels as labels,
  graphWorkspaceLabels as assignments,
  graphs,
} from "../db/schema.js";

export function createOrganizationRepository(db: ReturnType<typeof createDb>) {
  return {
    folders: (owner: string) =>
      db
        .select({ id: folders.id, name: folders.name })
        .from(folders)
        .where(eq(folders.ownerId, owner))
        .orderBy(asc(folders.name)),
    labels: (owner: string) =>
      db
        .select({ id: labels.id, name: labels.name, color: labels.color })
        .from(labels)
        .where(eq(labels.ownerId, owner))
        .orderBy(asc(labels.name)),
    async saveFolder(ownerId: string, input: FolderInput, id?: string) {
      const [row] = id
        ? await db
            .update(folders)
            .set({ ...input, updatedAt: new Date() })
            .where(and(eq(folders.ownerId, ownerId), eq(folders.id, id)))
            .returning({ id: folders.id })
        : await db
            .insert(folders)
            .values({ ...input, ownerId })
            .returning({ id: folders.id });
      return row;
    },
    async saveLabel(ownerId: string, input: LabelInput, id?: string) {
      const [row] = id
        ? await db
            .update(labels)
            .set({ ...input, updatedAt: new Date() })
            .where(and(eq(labels.ownerId, ownerId), eq(labels.id, id)))
            .returning({ id: labels.id })
        : await db
            .insert(labels)
            .values({ ...input, ownerId })
            .returning({ id: labels.id });
      return row;
    },
    async deleteLabel(owner: string, id: string) {
      const [row] = await db
        .delete(labels)
        .where(and(eq(labels.ownerId, owner), eq(labels.id, id)))
        .returning({ id: labels.id });
      return row;
    },
    deleteFolder(owner: string, id: string) {
      return db.transaction(async (tx) => {
        const target = and(eq(folders.ownerId, owner), eq(folders.id, id));
        // Block concurrent filing until all member graphs are safely unfiled.
        const [row] = await tx
          .select({ id: folders.id })
          .from(folders)
          .where(target)
          .for("update");
        if (!row) return;
        await tx
          .update(graphs)
          .set({ folderId: null })
          .where(and(eq(graphs.ownerId, owner), eq(graphs.folderId, id)));
        await tx.delete(folders).where(target);
        return row;
      });
    },
    organize(ownerId: string, graphId: string, patch: OrganizationPatch) {
      return db.transaction(async (tx) => {
        // Lock the destination before the graph, matching folder deletion order.
        if (patch.folderId) {
          const [folder] = await tx
            .select({ id: folders.id })
            .from(folders)
            .where(
              and(eq(folders.ownerId, ownerId), eq(folders.id, patch.folderId)),
            )
            .for("key share");
          if (!folder) return;
        }
        const target = and(eq(graphs.ownerId, ownerId), eq(graphs.id, graphId));
        const [row] = await tx
          .select({ id: graphs.id })
          .from(graphs)
          .where(target)
          .for("update");
        if (!row) return;
        if (
          patch.folderId !== undefined ||
          patch.isFavorite !== undefined ||
          patch.pinned !== undefined
        ) {
          await tx
            .update(graphs)
            .set({
              folderId: patch.folderId,
              isFavorite: patch.isFavorite,
              pinnedAt:
                patch.pinned === undefined
                  ? undefined
                  : patch.pinned
                    ? sql`coalesce(${graphs.pinnedAt},now())`
                    : null,
            })
            .where(target);
        }
        if (patch.labelIds) {
          await tx
            .delete(assignments)
            .where(
              and(
                eq(assignments.graphId, graphId),
                eq(assignments.ownerId, ownerId),
              ),
            );
          // The composite keys reject foreign labels, rolling back the entire patch.
          if (patch.labelIds.length)
            await tx
              .insert(assignments)
              .values(
                patch.labelIds.map((labelId) => ({
                  graphId,
                  labelId,
                  ownerId,
                })),
              );
        }
        return row;
      });
    },
  };
}
export type OrganizationRepository = ReturnType<
  typeof createOrganizationRepository
>;
