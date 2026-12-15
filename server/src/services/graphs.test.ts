import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { createGraphService, GraphNotFoundError } from "./graphs.js";
import type { GraphRepository } from "../repositories/graphs.js";

const id = "00000000-0000-4000-8000-000000000001";
const content = { name: "Architecture", nodes: [], edges: [] };
const graph = {
  ...content,
  id,
  version: 1,
  labels: [],
  collaborators: [],
  ownerId: null,
  folderId: null,
  shareSlug: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};
const repository = {
  list: vi.fn(async () => [{ ...graph, nodeCount: 0, edgeCount: 0 }]),
  find: vi.fn<GraphRepository["find"]>(async () => graph),
  create: vi.fn(async () => graph),
  update: vi.fn<GraphRepository["update"]>(async () => graph),
};
const service = createGraphService(repository);
const ownerId = "00000000-0000-4000-8000-000000000002";
const app = createApp(
  service,
  undefined,
  {
    routes: new Hono(),
    resolve: async () => ({
      account: { id: ownerId, name: "Owner" },
      cookies: [],
    }),
  },
  "http://localhost",
);
const json = (body: unknown, method = "POST") => ({
  method,
  headers: { "Content-Type": "application/json", Origin: "http://localhost" },
  body: JSON.stringify(body),
});

describe("graph service and routes", () => {
  beforeEach(() => vi.clearAllMocks());
  it("creates, lists, fetches, and updates through the service", async () => {
    expect((await app.request("/api/graphs", json(content))).status).toBe(201);
    expect(repository.create).toHaveBeenCalledWith(ownerId, content);
    expect((await app.request("/api/graphs")).status).toBe(200);
    expect((await app.request(`/api/graphs/${id}`)).status).toBe(200);
    expect(
      (await app.request(`/api/graphs/${id}`, json(content, "PUT"))).status,
    ).toBe(200);
    expect(repository.update).toHaveBeenCalledWith(ownerId, id, content);
  });
  it("maps missing records to typed errors and 404 responses", async () => {
    repository.find.mockResolvedValueOnce(undefined);
    await expect(service.get(ownerId, id)).rejects.toBeInstanceOf(
      GraphNotFoundError,
    );
    repository.update.mockResolvedValueOnce(undefined);
    expect(
      (await app.request(`/api/graphs/${id}`, json(content, "PUT"))).status,
    ).toBe(404);
    repository.find.mockResolvedValueOnce(undefined);
    expect((await app.request(`/api/graphs/${id}`)).status).toBe(404);
  });
  it("rejects malformed JSON, IDs, queries, dangling edges, and metadata writes", async () => {
    expect(
      (
        await app.request("/api/graphs", {
          method: "POST",
          headers: { Origin: "http://localhost" },
          body: "{",
        })
      ).status,
    ).toBe(400);
    expect((await app.request("/api/graphs/nope")).status).toBe(400);
    expect((await app.request("/api/graphs?ownerId=other")).status).toBe(400);
    expect((await app.request(`/api/graphs/${id}?extra=true`)).status).toBe(
      400,
    );
    for (const body of [
      { ...content, ownerId: id },
      { ...content, name: " " },
      {
        ...content,
        edges: [{ id: "edge", source: "missing", target: "missing" }],
      },
    ]) {
      expect((await app.request("/api/graphs", json(body))).status).toBe(400);
      expect(
        (await app.request(`/api/graphs/${id}`, json(body, "PUT"))).status,
      ).toBe(400);
    }
    expect(repository.create).not.toHaveBeenCalled();
    expect(repository.update).not.toHaveBeenCalled();
  });
});
