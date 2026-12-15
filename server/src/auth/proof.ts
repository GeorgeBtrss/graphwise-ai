import { randomBytes } from "node:crypto";
import { serve } from "@hono/node-server";
import { createAuthProofApp } from "./proofApp.js";

if (process.env.NODE_ENV === "production")
  throw new Error("Auth proof cannot run in production");
const app = createAuthProofApp({
  baseUrl: process.env.AUTH_PROOF_BASE_URL ?? "",
  cookieSecret:
    process.env.AUTH_PROOF_COOKIE_SECRET ??
    randomBytes(32).toString("base64url"),
});
serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 3401 }, () => {
  console.log("Isolated auth proof API listening on http://localhost:3401");
});
