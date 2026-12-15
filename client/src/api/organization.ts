import {
  folderList,
  labelList,
  type OrganizationPatch,
  type FolderInput,
  type LabelInput,
} from "@graphwise/shared";
import { apiRequest } from "./graphs";

function write(path: string, body: unknown, method = "PATCH") {
  return apiRequest(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
export const organizationApi = {
  folders: async () => folderList.parse(await apiRequest("/folders")),
  labels: async () => labelList.parse(await apiRequest("/labels")),
  saveFolder: (input: FolderInput, id?: string) =>
    write(id ? "/folders/" + id : "/folders", input, id ? "PATCH" : "POST"),
  saveLabel: (input: LabelInput, id?: string) =>
    write(id ? "/labels/" + id : "/labels", input, id ? "PATCH" : "POST"),
  remove: (kind: "folders" | "labels", id: string) =>
    apiRequest("/" + kind + "/" + id, { method: "DELETE" }),
  organize: (id: string, patch: OrganizationPatch) =>
    write("/graphs/" + id + "/organization", patch),
};
