import { expect, test } from "./fixtures";
import {
  graphListSchema,
  graphResponseSchema,
} from "../../packages/shared/src/graph";

test("organize graphs with folders, preset and custom colours, favorites and pins", async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  const tag = crypto.randomUUID().slice(0, 8);
  const folder = "Team " + tag,
    renamed = "Project " + tag,
    name = "Graph " + tag,
    label = "Sky " + tag,
    second = "Custom " + tag;
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("textbox", { name: "Name" });
  const save = async () => {
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(button("Create graph")).toBeEnabled();
  };
  const organize = async () => {
    await button("Actions for " + name).click();
    await button("Organize").click();
  };
  const custom = dialog.getByLabel("Custom colour");
  const list = async () =>
    graphListSchema.parse(await (await request.get("/api/graphs")).json());
  await page.goto("/");
  await button("+ New folder").click();
  await input.fill(folder);
  await save();
  await button("Edit folder " + folder).click();
  await input.fill(renamed);
  await save();
  await button(renamed).click();
  await button("Create graph").click();
  await page.getByLabel("Graph name").fill(name);
  await button("Add node").click();
  await button("Save graph").click();
  await expect(page.getByRole("status")).toHaveText("Graph saved");
  await button("Graphs").click();
  await expect(button(name)).toBeVisible();
  const original = (await list()).find((g) => g.name === name)!;
  expect(original.folderId).toBeTruthy();
  await button("+ New label").click();
  await input.fill(label);
  await button("Amber").click();
  await expect(custom).toHaveValue("#fbbf24");
  await save();
  await button("+ New label").click();
  await input.fill(second);
  await custom.fill("#134b7f");
  await expect(dialog.getByText("#134B7F")).toBeVisible();
  await save();
  await organize();
  await dialog.getByLabel(label, { exact: true }).check();
  await dialog.getByLabel(second, { exact: true }).check();
  await dialog.getByLabel("Pin to top").check();
  await save();
  await button("Favorite " + name).click();
  await expect(button("Favorite " + name)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.reload();
  await button("Favorites").click();
  await expect(button(name)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Pinned", exact: true }),
  ).toBeVisible();
  await expect(button("Filter by " + label).locator("i")).toHaveCSS(
    "background-color",
    "rgb(251, 191, 36)",
  );
  await expect(button("Filter by " + second).locator("i")).toHaveCSS(
    "background-color",
    "rgb(19, 75, 127)",
  );
  await button(renamed).click();
  await button(label).click();
  const search = page.getByRole("searchbox");
  await search.fill(tag);
  const sort = page.getByRole("combobox", { name: "Sort graphs" });
  await sort.selectOption("name");
  await button(name).click();
  await button("Graphs").click();
  await expect(search).toHaveValue(tag);
  await expect(sort).toHaveValue("name");
  await expect(button(renamed)).toHaveAttribute("aria-pressed", "true");
  await expect(button(label)).toHaveAttribute("aria-pressed", "true");
  const updated = (await list()).find((g) => g.id === original.id)!;
  expect(updated.labelIds.length).toBe(2);
  expect(updated.updatedAt).toBe(original.updatedAt);
  const extra = graphResponseSchema.parse(
    await (
      await request.post("/api/graphs", {
        data: { name: "Another " + tag, nodes: [], edges: [] },
      })
    ).json(),
  );
  await request.patch("/api/graphs/" + extra.id + "/organization", {
    data: { labelIds: updated.labelIds },
  });
  await button("All graphs").click();
  await button("Edit label " + label).click();
  await input.fill(label + " new");
  await custom.fill("#efab01");
  await save();
  const chips = button("Filter by " + label + " new");
  await expect(chips).toHaveCount(2);
  for (const chip of await chips.all())
    await expect(chip.locator("i")).toHaveCSS(
      "background-color",
      "rgb(239, 171, 1)",
    );
  await organize();
  await dialog.getByRole("combobox").selectOption("");
  await dialog.getByLabel("Pin to top").uncheck();
  await save();
  await button("Unfiled").click();
  await expect(button(name)).toBeVisible();
  await organize();
  await dialog.getByRole("combobox").selectOption({ label: renamed });
  await save();
  await expect(button(name)).toHaveCount(0);
  for (const [kind, value] of [
    ["folder", renamed],
    ["label", label + " new"],
    ["label", second],
  ]) {
    await button("Edit " + kind + " " + value).click();
    await button("Delete " + kind).click();
    await button("Delete").click();
    await expect(dialog).toHaveCount(0);
    await expect(button("Edit " + kind + " " + value)).toHaveCount(0);
  }
  await page.reload();
  await expect(button(name)).toBeVisible();
  const kept = (await list()).find((g) => g.id === original.id);
  expect(kept).toMatchObject({
    folderId: null,
    labelIds: [],
    isFavorite: true,
    pinnedAt: null,
    nodeCount: 1,
  });
  await button("Favorite " + name).click();
  await expect(button("Favorite " + name)).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await request.delete("/api/graphs/" + original.id);
  await request.delete("/api/graphs/" + extra.id);
});

test("foreign folders, labels and graphs cannot be used across accounts", async ({
  request,
  context,
  baseURL,
}) => {
  const tag = crypto.randomUUID().slice(0, 8);
  const graph = { name: tag, nodes: [], edges: [] };
  const create = async (path: string, data: object) => {
    const response = await request.post("/api/" + path, { data });
    expect(response.status()).toBe(201);
    const { id }: { id: string } = await response.json();
    return id;
  };
  const folderId = await create("folders", { name: tag }),
    labelId = await create("labels", { name: tag, color: "#ff0000" }),
    id = await create("graphs", graph);
  expect(
    (
      await request.post("/api/folders", { data: { name: tag.toUpperCase() } })
    ).status(),
  ).toBe(409);
  const other = await context
    .browser()!
    .newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
  const b = other.request;
  try {
    expect((await b.get("/api/folders")).status()).toBe(401);
    await b.get("http://localhost:3501/test/session?user=b");
    for (const [kind, target, data] of [
      ["folders", folderId, { name: "Other" }],
      ["labels", labelId, { name: "Other", color: "#123456" }],
    ] as const) {
      const path = "/api/" + kind;
      expect(await (await b.get(path)).text()).not.toContain(target);
      expect((await b.patch(path + "/" + target, { data })).status()).toBe(404);
      expect((await b.delete(path + "/" + target)).status()).toBe(404);
    }
    expect(
      (await b.post("/api/graphs", { data: { ...graph, folderId } })).status(),
    ).toBe(404);
    expect(
      (
        await b.patch("/api/graphs/" + id + "/organization", {
          data: { pinned: true },
        })
      ).status(),
    ).toBe(404);
    const own = graphResponseSchema.parse(
      await (await b.post("/api/graphs", { data: graph })).json(),
    );
    for (const data of [
      { folderId },
      { labelIds: [labelId], isFavorite: true },
    ]) {
      expect(
        (
          await b.patch("/api/graphs/" + own.id + "/organization", { data })
        ).status(),
      ).toBe(404);
    }
    await b.delete("/api/graphs/" + own.id);
  } finally {
    await other.close();
    await request.delete("/api/graphs/" + id);
    await request.delete("/api/folders/" + folderId);
    await request.delete("/api/labels/" + labelId);
  }
});
