import { z } from "zod";

export const authQuerySchema = z.strictObject({
  disableCookieCache: z.enum(["true", "false"]).optional(),
  disableRefresh: z.enum(["true", "false"]).optional(),
});
export const authCallbackSchema = z.strictObject({
  neon_auth_session_verifier: z.string().min(1).max(8192).optional(),
});
export const accountSchema = z.object({ id: z.uuid(), name: z.string() });
export const sessionResponseSchema = z.object({
  account: accountSchema.nullable(),
});
export type Account = z.infer<typeof accountSchema>;

const secureUrl = z
  .url()
  .refine(
    (value) =>
      !/[?#@]/.test(value) &&
      (/^https:\/\//.test(value) ||
        /^http:\/\/(localhost|127\.0\.0\.1|auth-fixture)(:\d+)?(\/|$)/.test(
          value,
        )),
  );
export const authConfigSchema = z.strictObject({
  baseUrl: secureUrl,
  origin: secureUrl.refine((value) => /^https?:\/\/[^/]+$/.test(value)),
  cookieSecret: z.string().min(32),
});
export function authSignInSchema(origin: string) {
  return z.strictObject({
    provider: z.literal("github"),
    callbackURL: z.literal(`${origin}/api/auth/callback`),
    errorCallbackURL: z.literal(`${origin}/`).optional(),
    disableRedirect: z.boolean().optional(),
  });
}
