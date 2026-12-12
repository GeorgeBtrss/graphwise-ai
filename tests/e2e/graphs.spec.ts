import { expect, test } from "@playwright/test";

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
