import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

// Dev runs compiled JavaScript. Node can execute TypeScript directly, but the
// import paths TypeScript emits ("./app.js") are not the paths the raw .ts
// files use, so one source tree cannot feed both modes.

const tsc = spawn("tsc", ["--watch", "--preserveWatchOutput"], {
  stdio: "inherit",
  shell: true,
});

const entry = new URL("../dist/index.js", import.meta.url);

for (let attempt = 0; attempt < 50; attempt += 1) {
  if (existsSync(entry)) {
    break;
  }
  if (attempt === 49) {
    tsc.kill();
    throw new Error("Server build did not produce dist/index.js");
  }
  await delay(200);
}

const server = spawn("node", ["--watch", "dist/index.js"], {
  stdio: "inherit",
  shell: true,
});

function shutdown() {
  tsc.kill();
  server.kill();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
