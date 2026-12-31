import { test, expect } from "./fixtures";
import { graphResponseSchema } from "../../packages/shared/src/graph";

test("edit legacy edges, connect on mobile and preserve named directions", async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  const name = "Connections " + crypto.randomUUID();
  const legacy = {
    name,
    nodeLabels: [],
    nodes: ["API", "DB", "Queue"].map((label, i) => ({
      id: label,
      data: { label },
      position: { x: 50, y: 80 + i * 180 },
    })),
    edges: [{ id: "old", source: "API", target: "DB" }],
  };
  const graph = graphResponseSchema.parse(
    await (await request.post("/api/graphs", { data: legacy })).json(),
  );
  const path = "/api/graphs/" + graph.id;
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const click = async (...names: string[]) => {
    for (const n of names) await btn(n).click();
  };
  const edges = page.locator(".react-flow__edge");
  const input = page.getByRole("textbox", {
    name: "Connection name",
    exact: true,
  });
  const save = async () => {
    await click("Save graph");
    await expect(page.getByRole("status")).toHaveText("Graph saved");
  };
  try {
    await page.goto("/");
    await click(name);
    const line = edges.locator(".react-flow__edge-path");
    await expect(line).toHaveAttribute("marker-end", /url/);
    // A vertical SVG path has zero bounding-box width, even with a wide
    // pointer target. Click its actual midpoint through the canvas transform.
    const clickLine = async () => {
      const point = await line.evaluate((el) => {
        const path = el as SVGPathElement;
        const middle = path
          .getPointAtLength(path.getTotalLength() / 2)
          .matrixTransform(path.getScreenCTM()!);
        return { x: middle.x, y: middle.y };
      });
      await page.mouse.click(point.x, point.y);
      await expect(input).toBeVisible();
    };
    await clickLine();
    await input.fill("SQL");
    await click("Reverse direction");
    await expect(page.locator(".properties dd")).toHaveText(["DB", "API"]);
    await click("Undo");
    await expect(page.locator(".properties dd")).toHaveText(["API", "DB"]);
    await click("Redo", "Close edge details");
    await expect(page.locator(".edge-caption")).toHaveText("SQL");
    await expect(line).toHaveAttribute("marker-start", /url/);
    await expect(edges).toHaveAttribute("aria-label", "DB to API: SQL");
    await clickLine();
    await expect(input).toHaveValue("SQL");
    await click("Close edge details");
    await save();
    expect((await request.put(path, { data: legacy })).status()).toBe(409);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.reload();
    await click(name, "Nodes", "Details for API");
    await expect(page.getByText("Incoming", { exact: true })).toBeVisible();
    await click("+ Add connection");
    const options = page.locator(".connection-options button");
    await expect(options).toHaveCount(1);
    const search = page.getByRole("searchbox", { name: "To", exact: true });
    await search.fill("missing");
    await expect(options).toHaveCount(0);
    await search.fill("que");
    await click("Queue · 3");
    await page.getByLabel("Connection name (optional)").fill("Jobs");
    await click("Connect");
    await expect(input).toHaveValue("Jobs");
    await click("Close edge details", "Nodes", "Details for API");
    await expect(page.getByText("Outgoing", { exact: true })).toBeVisible();
    await page.locator(".connection").filter({ hasText: "Jobs" }).click();
    await click("Delete edge");
    await expect(edges).toHaveCount(1);
    await click("Undo");
    await expect(edges).toHaveCount(2);
    await save();
    await page.reload();
    await click(name);
    await expect(edges).toHaveCount(2);
    const expected = [
      { id: "old", source: "DB", target: "API", label: "SQL" },
      { source: "API", target: "Queue", label: "Jobs" },
    ];
    const copy = await (
      await request.post(path + "/duplicate", {
        data: { name: name + " copy" },
      })
    ).json();
    const copyPath = "/api/graphs/" + copy.id;
    try {
      const read = async (url: string) =>
        graphResponseSchema.parse(await (await request.get(url)).json());
      expect((await read(copyPath)).edges).toMatchObject(expected);
      await click("Nodes", "Details for API");
      await page.locator(".connection").filter({ hasText: "SQL" }).click();
      await input.fill("");
      await click("Close edge details");
      await save();
      expect((await read(path)).edges[0]).not.toHaveProperty("label");
      expect((await read(copyPath)).edges).toMatchObject(expected);
    } finally {
      await request.delete(copyPath);
    }
  } finally {
    await request.delete(path);
  }
});
