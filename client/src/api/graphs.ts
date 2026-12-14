import {
  graphListSchema,
  graphResponseSchema,
  graphSaveContentSchema,
  type GraphSaveContent,
} from "@graphwise/shared";

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(`/api/graphs${path}`, init);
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
  return response.json();
}

export const graphApi = {
  async list() {
    return graphListSchema.parse(await request(""));
  },
  async get(id: string) {
    return graphResponseSchema.parse(await request(`/${id}`));
  },
  async save(id: string | null, content: GraphSaveContent) {
    const parsed = graphSaveContentSchema.safeParse(content);
    if (!parsed.success) {
      throw new Error(
        "Enter a graph name and a label for every node. Graphs support up to 500 nodes and 2,000 edges.",
      );
    }
    return graphResponseSchema.parse(
      await request(id ? `/${id}` : "", {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      }),
    );
  },
};
