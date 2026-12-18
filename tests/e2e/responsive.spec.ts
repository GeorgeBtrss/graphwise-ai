import { expect, test } from "./fixtures";

test("mobile navigation and node editing keep the canvas accessible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const fits = async () =>
    expect(
      await page
        .locator("main")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  await button("Workspace").click();
  await button("Favorites").click();
  await expect(page.getByRole("heading", { name: "Favorites" })).toBeVisible();
  await button("Workspace").click();
  await button("+ New label").click();
  await page.getByRole("textbox", { name: "Name" }).fill("Test");
  await button("Amber").click();
  await button("Cancel").click();
  await page.keyboard.press("Escape");
  await expect(button("Workspace")).toBeFocused();
  await fits();
  await button("Create graph").click();
  await button("Nodes").click();
  await button("Add node").click();
  await page.getByLabel("Node label").fill("Gateway");
  await button("Close Nodes").click();
  await expect(page.locator(".react-flow__node")).toHaveText("Gateway");
  await fits();
  await page.setViewportSize({ width: 1200, height: 800 });
  await expect(page.getByLabel("Node label")).toHaveValue("Gateway");
  await expect(button("Nodes")).toHaveCount(0);
  await button("Undo").click();
  await expect(page.getByLabel("Node label")).toHaveValue("New node");
});
