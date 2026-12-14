import { expect, it, vi } from "vitest";
import { createAccountService } from "./accounts.js";

it("maps verified auth subjects through the account repository", async () => {
  const ensure = vi.fn(async () => "account-id");
  expect(await createAccountService({ ensure }).resolve("auth-subject")).toBe(
    "account-id",
  );
  expect(ensure).toHaveBeenCalledWith("auth-subject");
});
