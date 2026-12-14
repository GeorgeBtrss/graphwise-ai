import type { createAccountRepository } from "../repositories/accounts.js";

export function createAccountService(
  repository: ReturnType<typeof createAccountRepository>,
) {
  return { resolve: (authUserId: string) => repository.ensure(authUserId) };
}
