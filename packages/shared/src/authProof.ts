import { z } from "zod";

export const authProofOrigin = "http://localhost:5401";
export const authProofBaseUrl =
  "https://ep-lively-paper-bfq6h819.neonauth.c-5.us-west-2.aws.neon.tech/graphwise/auth";

export const authProofConfigSchema = z.strictObject({
  baseUrl: z.literal(authProofBaseUrl),
  cookieSecret: z.string().min(32),
});
export const authProofQuerySchema = z.strictObject({
  disableCookieCache: z.enum(["true", "false"]).optional(),
  disableRefresh: z.enum(["true", "false"]).optional(),
});
export const authProofCallbackSchema = z.strictObject({
  neon_auth_session_verifier: z.string().min(1).max(8192).optional(),
});
export const authProofSignInSchema = z.strictObject({
  provider: z.literal("github"),
  callbackURL: z.literal(`${authProofOrigin}/api/proof/callback`),
  errorCallbackURL: z.literal(`${authProofOrigin}/auth-proof.html`).optional(),
  disableRedirect: z.boolean().optional(),
});
export const authProofSignOutSchema = z.strictObject({});
