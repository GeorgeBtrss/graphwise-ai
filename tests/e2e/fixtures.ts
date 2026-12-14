import { test as base, expect } from "@playwright/test";

export const test = base.extend<{ authenticated: void }>({
  authenticated: [
    async ({ context, baseURL }, use) => {
      await context.setExtraHTTPHeaders({
        Origin: baseURL ?? "http://localhost:5173",
      });
      const response = await context.request.get(
        "http://localhost:3501/test/session?user=a",
      );
      expect(response.ok()).toBe(true);
      await use();
    },
    { auto: true },
  ],
  request: async ({ context }, use) => {
    await use(context.request);
  },
});
export { expect };
