// Test-only upstream service. This file is never copied into the runtime image.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { URL } from "node:url";

const sessions = new Map();
createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost:3501");
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  const cookie = (token, age = 3600) =>
    `__Secure-neon-auth.session_token=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
  const token = /(?:^|;\s*)__Secure-neon-auth.session_token=([^;]+)/.exec(
    req.headers.cookie ?? "",
  )?.[1];
  if (url.pathname === "/health") return res.end('{"status":"ok"}');
  if (url.pathname === "/test/session") {
    const user = url.searchParams.get("user") ?? "a";
    const value = randomUUID();
    sessions.set(value, user);
    res.setHeader("Set-Cookie", cookie(value));
    return res.end('{"ok":true}');
  }
  if (url.pathname.endsWith("/sign-out")) {
    sessions.delete(token);
    res.setHeader("Set-Cookie", cookie("", 0));
    return res.end('{"success":true}');
  }
  if (url.pathname.endsWith("/get-session")) {
    const user = sessions.get(token);
    if (!user) return res.end("null");
    const now = new Date().toISOString();
    return res.end(
      JSON.stringify({
        user: {
          id: `fixture-${user}`,
          name: `User ${user}`,
          email: `${user}@example.invalid`,
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        },
        session: {
          id: token,
          token,
          userId: `fixture-${user}`,
          createdAt: now,
          updatedAt: now,
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
        },
      }),
    );
  }
  res.statusCode = 404;
  res.end('{"error":"Not found"}');
}).listen(3501, "0.0.0.0");
