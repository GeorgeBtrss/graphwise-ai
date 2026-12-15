import { z } from "zod";

export const folderInput = z.strictObject({
  name: z.string().trim().min(1).max(48),
});
export const labelInput = folderInput.extend({
  color: z.string().regex(/^#[a-f0-9]{6}$/i),
});
export const folderList = z.array(folderInput.extend({ id: z.uuid() }));
export const labelList = z.array(labelInput.extend({ id: z.uuid() }));
export const organizationPatch = z
  .strictObject({
    folderId: z.uuid().nullable().optional(),
    labelIds: z
      .array(z.uuid().toLowerCase())
      .refine((ids) => new Set(ids).size === ids.length)
      .optional(),
    isFavorite: z.boolean().optional(),
    pinned: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0);
export type Folder = z.infer<typeof folderList>[number];
export type WorkspaceLabel = z.infer<typeof labelList>[number];
export type OrganizationPatch = z.infer<typeof organizationPatch>;
export type FolderInput = z.infer<typeof folderInput>;
export type LabelInput = z.infer<typeof labelInput>;
