import { test, expect } from "./fixtures";
import { graphResponseSchema } from "../../packages/shared/src/graph";

test("find, filter and centre nodes without editing the graph", async ({
  page,
  request,
}) => {
  const name = "Find " + crypto.randomUUID();
  const data = {
    name,
    supportsEdgeLabels: true,
    nodeLabels: [
      { id: "a", name: "Backend", color: "#334455" },
      { id: "b", name: "Storage", color: "#773344" },
    ],
    nodes: [
      { id: "web", position: { x: 0, y: 0 }, data: { label: "Web" } },
      {
        id: "api",
        position: { x: 700, y: 0 },
        data: {
          label: "API",
          labelIds: ["a"],
          description: "Public endpoint",
          details: [{ id: "one", text: "Validate sessions" }],
        },
      },
      {
        id: "db",
        position: { x: 700, y: 94 },
        data: { label: "DB", labelIds: ["b"], description: "Public cache" },
      },
    ],
    edges: [
      { id: "e", source: "web", target: "api", label: "HTTPS" },
      { id: "f", source: "api", target: "db", label: "SQL" },
    ],
  };
  const graph = graphResponseSchema.parse(
    await (await request.post("/api/graphs", { data })).json(),
  );
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const search = page.getByRole("searchbox", { name: "Find nodes" });
  const centered = async (title: string) => {
    const card = page.locator(".react-flow__node").filter({ hasText: title });
    await expect
      .poll(async () => {
        const frame = await page.locator(".react-flow").boundingBox(),
          rect = await card.boundingBox();
        if (!frame || !rect) return Infinity;
        return Math.hypot(
          frame.x + frame.width / 2 - rect.x - rect.width / 2,
          frame.y + frame.height / 2 - rect.y - rect.height / 2,
        );
      })
      .toBeLessThan(3);
  };
  try {
    await page.goto("/");
    await btn(name).click();
    await expect(search).toBeVisible();
    await page.keyboard.press("Control+k");
    await expect(search).toBeFocused();
    await search.fill("SeSSions");
    await expect(page.locator(".search-match")).toHaveCount(1);
    await expect(page.locator(".react-flow__node.search-muted")).toHaveCount(2);
    await search.fill("PUBLIC");
    await page.getByText("Filter by label", { exact: true }).click();
    await btn("Filter by Backend").click();
    await expect(page.getByText("1 match", { exact: true })).toBeVisible();
    await btn("Filter by Storage").click();
    await expect(page.getByText("2 matches", { exact: true })).toBeVisible();
    await search.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect(btn("Go to DB")).toBeFocused();
    await page.keyboard.press("Enter");
    await centered("DB");
    await page.keyboard.press("Escape");
    await expect(page.locator(".search-muted")).toHaveCount(0);
    await btn("Details for API").click();
    await btn("Go to connected node Web").click();
    await centered("Web");
    await btn("Details for API").click();
    await btn("Go to connected node DB").click();
    await centered("DB");
    await expect(btn("Undo")).toBeDisabled();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(btn("Nodes")).toBeVisible();
    await page.keyboard.press("Control+k");
    await expect(search).toBeFocused();
    await search.fill("nothing");
    await expect(page.getByText("No matching nodes")).toBeVisible();
    await btn("Clear filters").click();
    await search.fill("backend");
    await btn("Go to API").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await centered("API");
    await btn("Nodes").click();
    await btn("Clear filters").click();
    await btn("Details for API").click();
    await btn("Go to connected node DB").click();
    await centered("DB");
    await btn("Save graph").click();
    await expect(page.getByRole("status")).toHaveText("Graph saved");
    await page.reload();
    await btn(name).click();
    await expect(page.locator(".react-flow__node")).toHaveCount(3);
    const persisted = graphResponseSchema.parse(
      await (await request.get("/api/graphs/" + graph.id)).json(),
    );
    expect(persisted.nodes).toEqual(graph.nodes);
    expect(persisted.edges).toEqual(graph.edges);
  } finally {
    await request.delete("/api/graphs/" + graph.id);
  }
});

test("dragging through a stationary node pushes it from every side and releases it", async ({
  page,
  request,
}) => {
  const name = "Push " + crypto.randomUUID();
  const data = {
    name,
    nodes: ["Moving", "Still"].map((label, i) => ({
      id: label,
      data: { label },
      position: { x: i * 240, y: 0 },
    })),
    edges: [],
  };
  const graph = graphResponseSchema.parse(
    await (await request.post("/api/graphs", { data })).json(),
  );
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  try {
    await page.goto("/");
    await btn(name).click();
    const cards = page.locator(".react-flow__node");
    await expect(cards).toHaveCount(2);
    for (let i = 0; i < 4; i++) await btn("Zoom Out").click();
    const moving = cards.filter({ hasText: "Moving" }),
      still = cards.filter({ hasText: "Still" });
    await moving.hover();
    const box = await still.boundingBox();
    if (!box) throw new Error("Missing card");
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    const move = (dx: number, dy: number) =>
      page.mouse.move(x + dx * box.width, y + dy * box.height, { steps: 16 });
    const offset = async (axis: "x" | "y") =>
      (await still.boundingBox())![axis] - box[axis];
    await page.mouse.down();
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const axis = dx ? "x" : "y",
        sign = dx || dy;
      await move(-1.4 * dx, -2.5 * dy);
      await move(-0.7 * dx, -0.7 * dy);
      await expect
        .poll(async () => sign * (await offset(axis)))
        .toBeGreaterThan(5);
      await move(0.4 * dx, 0.4 * dy);
      await expect
        .poll(async () => sign * (await offset(axis)))
        .toBeGreaterThan(5);
      await move(1.4 * dx, 2.5 * dy);
      await expect
        .poll(async () => Math.abs(await offset(axis)))
        .toBeLessThan(1);
    }
    await page.mouse.up();
    await btn("Save graph").click();
    await expect(page.getByRole("status")).toHaveText("Graph saved");
    const persisted = graphResponseSchema.parse(
      await (await request.get("/api/graphs/" + graph.id)).json(),
    );
    expect(persisted.nodes[1]).toEqual(graph.nodes[1]);
    await btn("Undo").click();
    await expect(btn("Undo")).toBeDisabled();
  } finally {
    await request.delete("/api/graphs/" + graph.id);
  }
});
