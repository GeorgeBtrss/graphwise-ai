import { test, expect } from "./fixtures";
import { graphResponseSchema } from "../../packages/shared/src/graph";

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
    const label = page.locator(".react-flow__edge").getByText("Sync");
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
    const shortened = page
      .locator(".react-flow__edge")
      .getByText(/Background.*…/);
    await expect(shortened).toBeInViewport();
    await shortened.click({ timeout: 5000 });
    await expect(input).toHaveValue(longName);
  } finally {
    await request.delete("/api/graphs/" + graph.id);
  }
});
