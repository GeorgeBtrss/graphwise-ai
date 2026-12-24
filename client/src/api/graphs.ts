import {
  graphListSchema,
  graphNameSchema,
  graphResponseSchema,
  graphSaveContentSchema,
  type GraphSaveContent,
} from "@graphwise/shared";

export async function apiRequest(
  path: string,
  init?: RequestInit,
): Promise<unknown> {
  const response = await fetch(`/api${path}`, init);
  if (!response.ok) {
    if (response.status === 401)
      window.dispatchEvent(new Event("graphwise:unauthorized"));
    const body: unknown = await response.json().catch(() => null);
    const message =
      body &&
      typeof body === "object" &&
      "error" in body &&
      typeof body.error === "string"
        ? body.error
        : "Graph request failed";
    throw new Error(message);
  }
  return response.status === 204 ? undefined : response.json();
}

const request = (path: string, init?: RequestInit) =>
  apiRequest("/graphs" + path, init);
export const graphApi = {
  async rename(id: string, name: string) {
    await request(`/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(graphNameSchema.parse({ name })),
    });
  },
  async duplicate(id: string, name: string) {
    await request(`/${id}/duplicate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(graphNameSchema.parse({ name })),
    });
  },
  async remove(id: string) {
    await request(`/${id}`, { method: "DELETE" });
  },
  async list() {
    return graphListSchema.parse(await request(""));
  },
  async get(id: string) {
    return graphResponseSchema.parse(await request(`/${id}`));
  },
  async save(id: string | null, content: GraphSaveContent, folderId?: string) {
    const parsed = graphSaveContentSchema.safeParse({
      ...content,
      supportsEdgeLabels: true,
    });
    if (!parsed.success) {
      if (
        content.nodes.some((n) => n.data.details?.some((d) => !d.text.trim()))
      )
        throw new Error("Fill or remove empty detail points before saving.");
      throw new Error(
        "Enter a graph name and a label for every node. Graphs support up to 500 nodes and 2,000 edges.",
      );
    }
    return graphResponseSchema.parse(
      await request(id ? `/${id}` : "", {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          !id && folderId ? { ...parsed.data, folderId } : parsed.data,
        ),
      }),
    );
  },
};
