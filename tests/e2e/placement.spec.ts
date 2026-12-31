import { test, expect } from "./fixtures";
import { graphResponseSchema } from "../../packages/shared/src/graph";

test("Add node leaves detail controls clear when cards grow", async ({
  page,
  request,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Create graph").click();
  const name = "Placement " + crypto.randomUUID();
  await page.getByRole("textbox", { name: "Graph name" }).fill(name);
  await button("Add node").click();
  await button("Add node").click();
  const nodes = page.locator(".react-flow__node");
  const secondPosition = () =>
    nodes.last().evaluate((el) => (el as HTMLElement).style.transform);
  await expect(nodes).toHaveCount(2);
  const original = await secondPosition();
  await page
    .getByRole("button", { name: "Details for New node" })
    .first()
    .click();
  await page
    .getByRole("textbox", { name: "Description" })
    .fill("Routes traffic. ".repeat(24));
  await button("Close node details").click();
  await button("Expand all").click();
  await button("Fit View").click();
  const gap = () =>
    nodes.evaluateAll(
      ([a, b]) =>
        b!.getBoundingClientRect().top - a!.getBoundingClientRect().bottom,
    );
  // The collapsed card still has a Show details control. Its extra height
  // needs display clearance even though the original saved position is fixed.
  const collapsedGap = () =>
    nodes.evaluateAll(([a, b]) => {
      const top = (el: Element) =>
        new DOMMatrixReadOnly(getComputedStyle(el).transform).m42;
      return top(b!) - top(a!) - (a as HTMLElement).offsetHeight;
    });
  await expect.poll(gap).toBeGreaterThan(0);
  await nodes
    .first()
    .getByRole("button", { name: /Hide details/ })
    .click();
  await expect(nodes.first()).not.toContainText("Routes traffic");
  await expect.poll(collapsedGap).toBe(48);
  await button("Expand all").click();
  await expect.poll(gap).toBeGreaterThan(0);
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/api/graphs") && r.request().method() === "POST",
  );
  await button("Save graph").click();
  const graph = graphResponseSchema.parse(await (await response).json());
  try {
    await expect(page.getByRole("status")).toHaveText("Graph saved");
    await expect.poll(gap).toBeGreaterThan(0);
    const pos = graph.nodes[1]!.position;
    expect(original).toBe(`translate(${pos.x}px, ${pos.y}px)`);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.reload();
    await button(name).click();
    await expect(nodes.first()).toContainText("Routes traffic");
    await expect.poll(gap).toBeGreaterThan(0);
    await nodes
      .first()
      .getByRole("button", { name: /Hide details/ })
      .click();
    await expect.poll(collapsedGap).toBe(48);
    await nodes
      .first()
      .getByRole("button", { name: /Show details/ })
      .click();
    await expect.poll(gap).toBeGreaterThan(0);
    await expect(button("Undo")).toBeDisabled();
  } finally {
    await request.delete("/api/graphs/" + graph.id);
  }
});
