import { expect, test } from "@playwright/test";
import { graphResponseSchema } from "../../packages/shared/src/graph";

test("API rejects self-connections and repeated pairs on create and update", async ({
  request,
}) => {
  const graph = {
    name: `Edge validation ${crypto.randomUUID()}`,
    nodes: [
      { id: "api", position: { x: 0, y: 0 }, data: { label: "API" } },
      { id: "db", position: { x: 200, y: 0 }, data: { label: "Database" } },
    ],
    edges: [{ id: "valid", source: "api", target: "db" }],
  };
  const created = await request.post("/api/graphs", { data: graph });
  expect(created.status()).toBe(201);
  const saved = graphResponseSchema.parse(await created.json());
  for (const connection of [
    { source: "api", target: "api" },
    { source: "api", target: "db" },
    { source: "db", target: "api" },
  ]) {
    const invalid = {
      ...graph,
      edges: [...graph.edges, { id: "invalid", ...connection }],
    };
    expect(
      (await request.post("/api/graphs", { data: invalid })).status(),
    ).toBe(400);
    expect(
      (
        await request.put(`/api/graphs/${saved.id}`, { data: invalid })
      ).status(),
    ).toBe(400);
  }
  const reopened = await request.get(`/api/graphs/${saved.id}`);
  expect(reopened.status()).toBe(200);
  expect(graphResponseSchema.parse(await reopened.json()).edges).toEqual(
    graph.edges,
  );
});

test("create, connect, save, reload, edit, and reopen a persisted graph", async ({
  page,
}) => {
  const name = `Architecture ${crypto.randomUUID()}`;
  await page.goto("/");
  await page.getByRole("button", { name: "Create graph", exact: true }).click();
  await page.getByRole("textbox", { name: "Graph name" }).fill(name);
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Node label", exact: true })
    .nth(0)
    .fill("API");
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Node label", exact: true })
    .nth(1)
    .fill("Database");
  await page
    .locator(".react-flow__node")
    .nth(0)
    .locator(".react-flow__handle-bottom")
    .dragTo(
      page
        .locator(".react-flow__node")
        .nth(1)
        .locator(".react-flow__handle-top"),
    );
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  for (const [source, target] of [
    [0, 0],
    [0, 1],
    [1, 0],
  ] as const) {
    await page
      .locator(".react-flow__node")
      .nth(source)
      .locator(".react-flow__handle-bottom")
      .dragTo(
        page
          .locator(".react-flow__node")
          .nth(target)
          .locator(".react-flow__handle-top"),
      );
    await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  }
  const originalPosition = await page
    .locator(".react-flow__node")
    .nth(0)
    .evaluate((element) => (element as HTMLElement).style.transform);
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Graph saved");
  await page.reload();
  await page.getByRole("button", { name, exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Node label", exact: true }).nth(0),
  ).toHaveValue("API");
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  const node = page.locator(".react-flow__node").nth(0);
  const before = await node.boundingBox();
  if (!before) throw new Error("Node is not visible");
  await page.mouse.move(
    before.x + before.width / 2,
    before.y + before.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    before.x + before.width / 2 + 60,
    before.y + before.height / 2 + 40,
    { steps: 10 },
  );
  await page.mouse.up();
  const movedPosition = await node.evaluate(
    (element) => (element as HTMLElement).style.transform,
  );
  expect(movedPosition).not.toBe(originalPosition);
  await page
    .getByRole("textbox", { name: "Node label", exact: true })
    .nth(1)
    .fill("Postgres");
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Graph saved");
  await page.getByRole("button", { name: "Graphs", exact: true }).click();
  await page.getByRole("button", { name, exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Node label", exact: true }).nth(1),
  ).toHaveValue("Postgres");
  await expect
    .poll(() =>
      page
        .locator(".react-flow__node")
        .nth(0)
        .evaluate((element) => (element as HTMLElement).style.transform),
    )
    .toBe(movedPosition);
  await page.screenshot({ path: test.info().outputPath("graph-editor.png") });
  await page
    .getByRole("button", { name: "Remove Postgres", exact: true })
    .click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(0);
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Graph saved");
  await page.reload();
  await page.getByRole("button", { name, exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Node label", exact: true }),
  ).toHaveCount(1);
  await expect(page.locator(".react-flow__edge")).toHaveCount(0);
});

test("failed saves retain the draft and unsaved navigation can be cancelled", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create graph", exact: true }).click();
  await page.getByRole("textbox", { name: "Graph name" }).fill("Retry draft");
  await page.route("**/api/graphs", async (route) => {
    if (route.request().method() === "POST")
      await route.fulfill({
        status: 503,
        json: { error: "Database unavailable" },
      });
    else await route.continue();
  });
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Database unavailable");
  await expect(page.getByRole("textbox", { name: "Graph name" })).toHaveValue(
    "Retry draft",
  );
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Graphs", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Graph name" })).toHaveValue(
    "Retry draft",
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Graphs", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Create graph", exact: true }),
  ).toBeVisible();
});
