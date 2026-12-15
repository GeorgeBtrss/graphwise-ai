import { it, expect, vi } from "vitest";
import { Hono } from "hono";
import { createApp } from "../app.js";
import { createOrganizationService } from "./organization.js";

const owner = "10000000-0000-4000-8000-000000000001";
const id = "20000000-0000-4000-8000-000000000002";
const repo = {
  folders: vi.fn(async () => []),
  labels: vi.fn(async () => []),
  saveFolder: vi.fn(async () => ({ id })),
  saveLabel: vi.fn(async () => ({ id })),
  deleteFolder: vi.fn(async (): Promise<{ id: string } | undefined> => ({
    id,
  })),
  deleteLabel: vi.fn(async () => ({ id })),
  organize: vi.fn(async () => ({ id })),
};
const service = createOrganizationService(repo);
const origin = "http://localhost";
const app = createApp(
  undefined,
  undefined,
  {
    routes: new Hono(),
    resolve: async () => ({ account: { id: owner, name: "A" }, cookies: [] }),
  },
  origin,
  service,
);
const send = (path: string, body: unknown, method = "POST") =>
  app.request("/api/" + path, {
    method,
    headers: { Origin: origin },
    body: JSON.stringify(body),
  });
const path = "graphs/" + id + "/organization";

it("checks session and origin for both workspace resources", async () => {
  for (const kind of ["folders", "labels"]) {
    expect((await createApp().request("/api/" + kind)).status).toBe(503);
    expect((await app.request("/api/" + kind, { method: "POST" })).status).toBe(
      403,
    );
    expect((await app.request("/api/" + kind + "?owner=other")).status).toBe(
      400,
    );
  }
});
it("accepts hex colors, trims names and uses the verified owner", async () => {
  const input = { name: " Test ", color: "#af32C1" };
  expect((await send("labels", input)).status).toBe(201);
  expect(repo.saveLabel).toHaveBeenCalledWith(
    owner,
    { ...input, name: "Test" },
    undefined,
  );
  for (const color of ["red", "#abcd", "#abcdef00", "url(x)"])
    expect((await send("labels", { ...input, color })).status).toBe(400);
  expect((await send("folders", { name: "   " })).status).toBe(400);
});
it("only accepts known organization fields and unique IDs", async () => {
  for (const change of [
    {},
    { ownerId: owner },
    { pinned: "yes" },
    { folderId: "x" },
    { labelIds: [id, id] },
    { nodes: [] },
  ]) {
    expect((await send(path, change, "PATCH")).status).toBe(400);
  }
  expect(
    (
      await send(
        path,
        { folderId: null, labelIds: [], isFavorite: false },
        "PATCH",
      )
    ).status,
  ).toBe(204);
  expect(repo.organize).toHaveBeenCalledWith(owner, id, {
    folderId: null,
    labelIds: [],
    isFavorite: false,
  });
});
it("maps missing resources, foreign keys and duplicate names to safe responses", async () => {
  repo.organize.mockRejectedValueOnce(
    new Error("query", { cause: { code: "23503" } }),
  );
  expect((await send(path, { labelIds: [id] }, "PATCH")).status).toBe(404);
  repo.saveFolder.mockRejectedValueOnce({ code: "23505" });
  expect((await send("folders", { name: "Taken" })).status).toBe(409);
  repo.deleteFolder.mockResolvedValueOnce(undefined);
  expect((await send("folders/" + id, undefined, "DELETE")).status).toBe(404);
});
