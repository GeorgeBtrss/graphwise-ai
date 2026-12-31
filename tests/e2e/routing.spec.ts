import { test, expect } from "./fixtures";
import { graphResponseSchema } from "../../packages/shared/src/graph";

for (const width of [1440, 375, 320]) {
  test.describe("routing at " + width, () => {
    test.use({ viewport: { width, height: 812 }, hasTouch: width < 600 });
    test("every caption owns its center even under a crossing path", async ({
      page,
      request,
    }) => {
      const name = "Priority " + crypto.randomUUID();
      const data = {
        name,
        supportsEdgeLabels: true,
        nodeLabels: [],
        nodes: ["Web", "API", "DB"].map((label, i) => ({
          id: label,
          data: { label },
          position: { x: 80, y: 100 + i * 94 },
        })),
        edges: [
          { id: "first", source: "Web", target: "API", label: "HTTPS" },
          { id: "second", source: "API", target: "DB", label: "SQL" },
          { id: "third", source: "Web", target: "DB", label: "Sync" },
        ],
      };
      const graph = graphResponseSchema.parse(
        await (await request.post("/api/graphs", { data })).json(),
      );
      try {
        await page.goto("/");
        await page.getByRole("button", { name, exact: true }).click();
        for (const { label } of data.edges) {
          const caption = page.getByText(label, { exact: true });
          await expect(caption).toBeVisible();
          const box = await caption.boundingBox();
          if (!box) throw new Error("Missing " + label);
          const x = box.x + box.width / 2,
            y = box.y + box.height / 2;
          if (width < 600) await page.touchscreen.tap(x, y);
          else await page.mouse.click(x, y);
          await expect(
            page.getByRole("textbox", { name: "Connection name" }),
          ).toHaveValue(label);
          await page
            .getByRole("button", { name: "Close edge details" })
            .click();
        }
      } finally {
        await request.delete("/api/graphs/" + graph.id);
      }
    });
  });
}

test("a connection across a stack stays selectable after reopening", async ({
  page,
  request,
}) => {
  const name = "Routing " + crypto.randomUUID();
  const data = {
    name,
    supportsEdgeLabels: true,
    nodeLabels: [],
    nodes: ["Web", "API", "DB"].map((label, i) => ({
      id: label,
      data: { label, description: "Service details ".repeat(10) },
      position: { x: 50, y: 80 + i * 180 },
    })),
    edges: [
      { id: "direct", source: "Web", target: "API" },
      { id: "next", source: "API", target: "DB" },
      { id: "long", source: "Web", target: "DB", label: "Sync" },
    ],
  };
  const graph = graphResponseSchema.parse(
    await (await request.post("/api/graphs", { data })).json(),
  );
  try {
    await page.goto("/");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await button(name).click();
    const path = page.locator(
      '.react-flow__edge[aria-label="Web to DB: Sync"] .react-flow__edge-path',
    );
    await expect(path).toHaveAttribute("d", /Q/);
    await button("Expand all").click();
    const label = page.getByRole("button", { name: "Sync", exact: true });
    await expect(label).toBeInViewport();
    await label.click({ timeout: 5000 });
    const input = page.getByRole("textbox", { name: "Connection name" });
    await expect(input).toHaveValue("Sync");
    await button("Reverse direction").click();
    await button("Undo").click();
    await expect(path).toHaveAttribute("marker-end", /url/);
    await button("Redo").click();
    await button("Close edge details").click();
    await button("Save graph").click();
    await expect(page.getByRole("status")).toHaveText("Graph saved");
    await page.setViewportSize({ width: 375, height: 812 });
    await page.reload();
    await button(name).click();
    await expect(
      page.locator(
        '.react-flow__edge[aria-label="DB to Web: Sync"] .react-flow__edge-path',
      ),
    ).toHaveAttribute("marker-start", /url/);
    await expect(label).toBeInViewport({ ratio: 0.95 });
    await label.click({ timeout: 5000 });
    await expect(input).toHaveValue("Sync");
    const longName = "Background synchronization";
    await input.fill(longName);
    await button("Close edge details").click();
    const shortened = page.getByRole("button", { name: longName, exact: true });
    await expect(shortened).toHaveText(/Background.*…/);
    await button("Fit View").click();
    await expect(shortened).toBeInViewport({ ratio: 1 });
    await shortened.click({ timeout: 5000 });
    await expect(input).toHaveValue(longName);
  } finally {
    await request.delete("/api/graphs/" + graph.id);
  }
});
