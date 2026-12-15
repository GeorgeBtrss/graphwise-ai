import { expect, test } from "./fixtures";
import { graphResponseSchema } from "../../packages/shared/src/graph";

test("manage saved graphs from the workspace and keep copies independent", async ({
  page,
  request,
}) => {
  const tag = crypto.randomUUID();
  const original = "Z " + tag;
  const renamed = "A " + tag;
  const copy = "B " + tag;
  const content = {
    name: original,
    nodes: ["Frontend", "API"].map((label, x) => ({
      id: label,
      data: { label },
      position: { x: x * 200, y: 0 },
    })),
    edges: [{ id: "link", source: "Frontend", target: "API" }],
  };
  const source = graphResponseSchema.parse(
    await (await request.post("/api/graphs", { data: content })).json(),
  );
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const search = page.getByRole("searchbox", { name: "Search graphs" });
  const sort = page.getByRole("combobox", { name: "Sort graphs" });
  const dialog = page.getByRole("dialog");
  const actions = async (name: string, action: string) => {
    await button("Actions for " + name).click();
    await button(action).click();
    await expect(dialog).toBeVisible();
  };
  await page.goto("/");
  await search.fill(tag.toUpperCase());
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByText("2 nodes · 1 edge")).toBeVisible();
  await actions(original, "Duplicate");
  const field = dialog.getByRole("textbox");
  await expect(field).toHaveValue("Copy of " + original);
  await field.fill(copy);
  const created = page.waitForResponse(
    (r) => r.url().endsWith("/duplicate") && r.status() === 201,
  );
  await button("Duplicate").click();
  const location = (await created).headers().location!;
  expect(location).toMatch(/^\/api\/graphs\//);
  await expect(button(copy)).toBeVisible();
  const duplicate = graphResponseSchema.parse(
    await (await request.get(location)).json(),
  );
  expect(duplicate.id).not.toBe(source.id);
  expect(duplicate.nodes).toEqual(source.nodes);
  expect(duplicate.edges).toEqual(source.edges);
  await actions(original, "Rename");
  await field.fill("  " + renamed + " ");
  await button("Rename").click();
  await expect(button(renamed)).toBeVisible();
  await page.reload();
  await search.fill(tag);
  const first = page.getByRole("listitem").first();
  await expect(first).toContainText(renamed);
  await sort.selectOption("created");
  await expect(first).toContainText(copy);
  await sort.selectOption("name");
  await expect(first).toContainText(renamed);
  await page.setViewportSize({ width: 375, height: 760 });
  await expect(page.locator("main")).toBeVisible();
  expect(
    await page
      .locator("main")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await button("Actions for " + copy).press("Enter");
  await button("Delete").click();
  await expect(button("Cancel")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(button(copy)).toBeVisible();
  await actions(copy, "Delete");
  await expect(dialog).toContainText(copy);
  await button("Delete").click();
  await expect(button(copy)).toHaveCount(0);
  await page.reload();
  await expect(button(renamed)).toBeVisible();
  await expect(button(copy)).toHaveCount(0);
  expect((await request.get(location)).status()).toBe(404);
  await search.fill("missing " + tag);
  await button("Clear search").click();
  await button(renamed).click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  await request.delete("/api/graphs/" + source.id);
});
