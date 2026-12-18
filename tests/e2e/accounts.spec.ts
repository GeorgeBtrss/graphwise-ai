import { test, expect } from "./fixtures";

test("a late save cannot restore editor state after sign-out or account change", async ({
  page,
  request,
  context,
}) => {
  const name = `Late save ${crypto.randomUUID()}`;
  const response = await request.post("/api/graphs", {
    data: { name, nodes: [], edges: [] },
  });
  const graph: { id: string } = await response.json();
  await page.goto("/");
  await page.getByRole("button", { name, exact: true }).click();
  await page
    .getByRole("textbox", { name: "Graph name" })
    .fill(`${name} edited`);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let entered = () => {};
  const saving = new Promise<void>((resolve) => {
    entered = resolve;
  });
  await page.route(`**/api/graphs/${graph.id}`, async (route) => {
    const result = await route.fetch();
    entered();
    await held;
    await route.fulfill({ response: result });
  });
  await page.getByRole("button", { name: "Save graph", exact: true }).click();
  await saving;
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /Account options for/ }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Continue with GitHub" }),
  ).toBeVisible();
  release();
  await expect(page.getByRole("textbox", { name: "Graph name" })).toHaveCount(
    0,
  );
  await context.request.get("http://localhost:3501/test/session?user=b");
  await page.reload();
  await expect(page.getByText("Signed in as User b")).toBeVisible();
  await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Create graph", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Graph name" })).toHaveValue(
    "Untitled graph",
  );
  await expect(
    page.getByRole("button", { name: "Undo", exact: true }),
  ).toBeDisabled();
});

test("accounts isolate graph lists and IDs, and sign-out clears the editor", async ({
  page,
  context,
  request,
  baseURL,
}) => {
  const created = await request.post("/api/graphs", {
    data: { name: `Private ${crypto.randomUUID()}`, nodes: [], edges: [] },
  });
  expect(created.status()).toBe(201);
  const graph: { id: string; name: string } = await created.json();
  await page.goto("/");
  await page.getByRole("button", { name: graph.name, exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Graph name" })).toHaveValue(
    graph.name,
  );
  await page.reload();
  await expect(page.getByText("Signed in as User a")).toBeVisible();
  await expect(
    page.getByRole("button", { name: graph.name, exact: true }),
  ).toBeVisible();
  const other = await context
    .browser()!
    .newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
  try {
    await other.request.get("http://localhost:3501/test/session?user=b");
    const path = `/api/graphs/${graph.id}`;
    const change = { data: { name: "Blocked" } };
    expect((await other.request.patch(path, change)).status()).toBe(404);
    expect(
      (await other.request.post(path + "/duplicate", change)).status(),
    ).toBe(404);
    expect((await other.request.delete(path)).status()).toBe(404);
    expect((await other.request.get(`/api/graphs/${graph.id}`)).status()).toBe(
      404,
    );
    expect(
      (
        await other.request.put(`/api/graphs/${graph.id}`, {
          data: { name: "Stolen", nodes: [], edges: [] },
        })
      ).status(),
    ).toBe(404);
    const list: { id: string }[] = await (
      await other.request.get("/api/graphs")
    ).json();
    expect(list.some((item) => item.id === graph.id)).toBe(false);
  } finally {
    await other.close();
  }
  await page.getByRole("button", { name: graph.name, exact: true }).click();
  await page.getByRole("button", { name: /Account options for/ }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Continue with GitHub" }),
  ).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Graph name" })).toHaveCount(
    0,
  );
  expect((await request.get(`/api/graphs/${graph.id}`)).status()).toBe(401);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Continue with GitHub" }),
  ).toBeVisible();
});
