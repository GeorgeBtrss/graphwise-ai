import { test, expect } from "./fixtures";

test("Add node leaves detail controls clear when cards grow", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Create graph").click();
  await button("Add node").click();
  await button("Add node").click();
  const nodes = page.locator(".react-flow__node");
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
  await expect.poll(gap).toBeGreaterThan(0);
  await nodes
    .first()
    .getByRole("button", { name: /Hide details/ })
    .click();
  await expect(nodes.first()).not.toContainText("Routes traffic");
});
