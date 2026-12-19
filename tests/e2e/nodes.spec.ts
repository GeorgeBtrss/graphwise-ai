import { test, expect } from "./fixtures";
import { graphResponseSchema } from "../../packages/shared/src/graph";

test("enhance legacy nodes, share graph labels, undo deletion and reopen on mobile", async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  const name = "Components " + crypto.randomUUID();
  const legacy = {
    name,
    nodes: ["API", "DB"].map((label, i) => ({
      id: label,
      position: { x: 50, y: 50 + i * 360 },
      data: { label },
    })),
    edges: [{ id: "e", source: "API", target: "DB" }],
  };
  const original = graphResponseSchema.parse(
    await (await request.post("/api/graphs", { data: legacy })).json(),
  );
  const path = "/api/graphs/" + original.id;
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const input = (name: string) =>
    page.getByRole("textbox", { name, exact: true });
  const nodes = page.locator(".react-flow__node");
  const save = async () => {
    await button("Save graph").click();
    await expect(page.getByRole("status")).toHaveText("Graph saved");
  };
  try {
    await page.goto("/");
    await button(name).click();
    await nodes.first().click();
    await input("Description").fill("Routes requests");
    await button("+ Add detail").click();
    await button("Save graph").click();
    await expect(page.getByRole("status")).toContainText("empty detail");
    await input("Detail 1").fill("Verify token");
    await button("+ Add detail").click();
    await input("Detail 2").fill("Check rate");
    await button("Move detail 2 up").click();
    await expect(input("Detail 1")).toHaveValue("Check rate");
    await button("Remove detail 2").click();
    await button("Undo").click();
    await button("+ New node label").click();
    await input("Label name").fill("Backend");
    await button("Violet").click();
    await button("Apply label").click();
    await button("Details for DB").click();
    await button("Assign Backend").click();
    await button("Edit node label Backend").click();
    await input("Label name").fill("Service");
    await page.getByLabel("Custom colour").fill("#299bcc");
    await button("Apply label").click();
    await expect(nodes.locator(".node-tag")).toHaveCount(2);
    await expect(nodes.locator(".node-tag i").first()).toHaveCSS(
      "background-color",
      "rgb(41, 155, 204)",
    );
    await button("Edit node label Service").click();
    page.once("dialog", (dialog) => dialog.accept());
    await button("Delete node label").click();
    await expect(nodes.locator(".node-tag")).toHaveCount(0);
    await button("Undo").click();
    await expect(nodes.locator(".node-tag")).toHaveCount(2);
    await button("Collapse all").click();
    await expect(nodes.first()).not.toContainText("Routes requests");
    await button("Expand all").click();
    await expect(nodes.first()).toContainText("Verify token");
    await input("Node label").first().fill("Gateway");
    await page.screenshot({ path: test.info().outputPath("properties.png") });
    await save();
    await button("Collapse all").click();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    expect((await request.put(path, { data: legacy })).status()).toBe(409);
    const copy = await (
      await request.post(path + "/duplicate", {
        data: { name: name + " copy" },
      })
    ).json();
    const duplicate = graphResponseSchema.parse(
      await (await request.get("/api/graphs/" + copy.id)).json(),
    );
    expect(duplicate.nodeLabels?.[0]?.name).toBe("Service");
    expect(duplicate.nodes[0]?.data.details?.map((d) => d.text)).toEqual([
      "Check rate",
      "Verify token",
    ]);
    await request.delete("/api/graphs/" + copy.id);
    await page.setViewportSize({ width: 375, height: 780 });
    await page.reload();
    await button(name).click();
    await expect(nodes.first()).toContainText("Routes requests");
    await expect(page.locator(".react-flow__edge")).toHaveCount(1);
    await button("Nodes").click();
    await button("Details for Gateway").click();
    await input("Description").fill("From mobile");
    await page.screenshot({ path: test.info().outputPath("phone.png") });
    await button("Assign Service").click();
    await button("Close node details").click();
    await save();
    await page.reload();
    await button(name).click();
    await expect(nodes.first()).toContainText("From mobile");
    await expect(nodes.first().locator(".node-tag")).toHaveCount(0);
    await expect(nodes.last()).toContainText("Service");
  } finally {
    await request.delete(path);
  }
});
