import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  envDir: false,
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5401,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:3401" },
  },
  build: {
    outDir: "../test-results/auth-proof/dist",
    rollupOptions: {
      input: fileURLToPath(new URL("./auth-proof.html", import.meta.url)),
    },
  },
});
