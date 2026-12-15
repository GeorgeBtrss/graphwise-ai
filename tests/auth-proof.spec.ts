import { expect, test } from "@playwright/test";
import { authProofOrigin } from "../packages/shared/src/authProof";

test("OAuth state errors explain recovery and a retry starts a fresh request", async ({
  page,
}) => {
  await page.goto("/auth-proof.html?error=state_mismatch");
  await expect(page.getByRole("alert")).toContainText(
    "Start a new GitHub sign-in",
  );
  await page.reload();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Check protected endpoint" }).click();
  await expect(page.getByRole("status")).toContainText("HTTP 401");
  await page.route("**/api/auth/sign-in/social", async (route) => {
    expect(route.request().postDataJSON()).toMatchObject({
      provider: "github",
    });
    await route.fulfill({
      status: 400,
      json: { message: "untrusted provider detail" },
    });
  });
  await page.getByRole("button", { name: "Continue with GitHub" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page).toHaveURL(/auth-proof\.html$/);
  await expect(page.getByRole("status")).toContainText("Sign-in failed");
  await expect(page.getByText("untrusted provider detail")).toHaveCount(0);
});

test("unknown OAuth errors do not echo callback parameters", async ({
  page,
}) => {
  await page.goto(
    "/auth-proof.html?error=untrusted-detail&error_description=private-detail",
  );
  await expect(page.getByRole("alert")).toHaveText(
    "Sign-in failed. Try again.",
  );
  await expect(page.getByText("private-detail")).toHaveCount(0);
});

test("React SDK restores a signed-out session and the real managed service denies private access", async ({
  page,
}) => {
  await page.goto("/auth-proof.html");
  await expect(page.getByText("Signed out", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue with GitHub" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Check protected endpoint" }).click();
  await expect(page.getByRole("status")).toContainText("HTTP 401");
  await page.reload();
  await expect(page.getByText("Signed out", { exact: true })).toBeVisible();
});

test("real managed Auth rejects forged session cookies", async ({
  request,
}) => {
  const response = await request.get("/api/proof/private", {
    headers: {
      Cookie:
        "__Secure-neon-auth.session_token=forged; __Secure-neon-auth.local.session_data=forged",
    },
  });
  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ error: "Unauthorized" });
});

test("proof proxy validates origins and provider without exposing other login methods", async ({
  request,
}) => {
  const data = {
    provider: "github",
    callbackURL: `${authProofOrigin}/api/proof/callback`,
  };
  expect(
    (
      await request.post("/api/auth/sign-in/social", {
        data,
        headers: { Origin: "https://evil.invalid" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/auth/sign-in/social", {
        data: { ...data, provider: "google" },
        headers: { Origin: authProofOrigin },
      })
    ).status(),
  ).toBe(400);
});
