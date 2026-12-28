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
      data: { label },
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
    await page.getByRole("button", { name, exact: true }).click();
    const label = page.locator(".react-flow__edge").getByText("Sync");
    await label.click({ timeout: 5000 });
    await expect(
      page.getByRole("textbox", { name: "Connection name" }),
    ).toHaveValue("Sync");
  } finally {
    await request.delete("/api/graphs/" + graph.id);
  }
});
