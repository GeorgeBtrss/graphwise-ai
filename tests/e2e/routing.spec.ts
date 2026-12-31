import { test, expect } from "./fixtures";
import { graphResponseSchema } from "../../packages/shared/src/graph";
import type { Page } from "@playwright/test";

async function expectDiagramInsideCanvas(page: Page) {
  const canvas = page.locator(".react-flow").first();
  await expect(canvas.locator(".edge-caption").first()).toBeVisible();
  await expect
    .poll(() =>
      canvas.evaluate((element) => {
        const frame = element.getBoundingClientRect();
        const items = element.querySelectorAll(
          ".react-flow__node,.edge-caption,.react-flow__edge-path",
        );
        return Array.from(items).every((item) => {
          const rect = item.getBoundingClientRect();
          return (
            rect.left >= frame.left + 8 &&
            rect.top >= frame.top + 8 &&
            rect.right <= frame.right - 8 &&
            rect.bottom <= frame.bottom - 8
          );
        });
      }),
    )
    .toBe(true);
}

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
        if (width === 1440) {
          // Drag before opening an inspector resizes and recenters the canvas.
          const card = (title: string) =>
            page.locator(".react-flow__node").filter({ hasText: title });
          const api = card("API");
          const line = page.locator(
            '[aria-label="Web to DB: Sync"] .react-flow__edge-path',
          );
          await expect(line).toHaveAttribute("d", /Q/);
          await expectDiagramInsideCanvas(page);
          await api.hover();
          const rect = await api.boundingBox();
          if (!rect) throw new Error("Missing API card");
          await page.mouse.down();
          await page.mouse.move(
            rect.x + rect.width * 1.5 + 50,
            rect.y + rect.height / 2,
            { steps: 12 },
          );
          await page.mouse.up();
          await expect
            .poll(async () => {
              const web = await card("Web").boundingBox();
              const moved = await api.boundingBox();
              return !!web && !!moved && moved.x > web.x + web.width;
            })
            .toBe(true);
          await expect(line).not.toHaveAttribute("d", /Q/);
          await page.getByRole("button", { name: "Undo", exact: true }).click();
          await expect(line).toHaveAttribute("d", /Q/);
        }
        for (const { label } of data.edges) {
          const caption = page.getByText(label, { exact: true });
          await expect(caption).toBeVisible();
          await expectDiagramInsideCanvas(page);
          // Closing the last inspector can recenter the diagram between a
          // boundingBox read and a raw mouse click. Keep the centre check,
          // then let Playwright follow the caption until its position settles.
          await expect
            .poll(() =>
              caption.evaluate((el) => {
                const box = el.getBoundingClientRect();
                return el.contains(
                  document.elementFromPoint(
                    box.x + box.width / 2,
                    box.y + box.height / 2,
                  ),
                );
              }),
            )
            .toBe(true);
          if (width < 600) await caption.tap();
          else await caption.click();
          await expect(
            page.getByRole("textbox", { name: "Connection name" }),
          ).toHaveValue(label);
          await page
            .getByRole("button", { name: "Close edge details" })
            .click();
        }
        if (width === 1440) {
          await page
            .getByRole("button", { name: "HTTPS", exact: true })
            .press("Enter");
          await expect(
            page.getByRole("textbox", { name: "Connection name" }),
          ).toHaveValue("HTTPS");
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
      data: {
        label,
        description: i === 1 ? "Service details ".repeat(10) : "",
      },
      position: { x: 50, y: 80 + i * 94 },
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
    for (let i = 0; i < 2; i++) {
      await button("Expand all").click();
      await button("Collapse all").click();
      await expect(
        page.getByRole("button", { name: /Show details/ }),
      ).toBeVisible();
      await expect
        .poll(() =>
          page
            .locator(".react-flow__node")
            .evaluateAll(
              (nodes) =>
                nodes[2]!.getBoundingClientRect().top -
                nodes[1]!.getBoundingClientRect().bottom,
            ),
        )
        .toBeGreaterThan(10);
      await expect(path).toHaveAttribute("d", /Q/);
    }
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
    await expectDiagramInsideCanvas(page);
    await shortened.click({ timeout: 5000 });
    await expect(input).toHaveValue(longName);
    await button("Close edge details").click();
    await button("Save graph").click();
    await expect(page.getByRole("status")).toHaveText("Graph saved");
    await page.setViewportSize({ width: 320, height: 812 });
    await page.reload();
    await button(name).click();
    await expect(shortened).toBeVisible();
    await expectDiagramInsideCanvas(page);
    await button("Zoom Out").click();
    const transform = () =>
      page
        .locator(".react-flow__viewport")
        .evaluate((el) => (el as HTMLElement).style.transform);
    const manual = await transform();
    await shortened.click();
    await input.fill("Sync");
    await button("Close edge details").click();
    await expect(label).toBeVisible();
    expect(await transform()).toBe(manual);
    await button("Fit View").click();
    await expectDiagramInsideCanvas(page);
  } finally {
    await request.delete("/api/graphs/" + graph.id);
  }
});
