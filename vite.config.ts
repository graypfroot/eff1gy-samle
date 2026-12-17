import react from "@vitejs/plugin-react";
import { cpSync, createReadStream, existsSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const items = join(import.meta.dirname, "eff1gy", "public", "items");

const borrowItems = (): Plugin => ({
  name: "items",
  configureServer(server) {
    server.middlewares.use("/items", (req, res, next) => {
      const file = join(items, decodeURIComponent((req.url ?? "").split("?")[0]).replace(/[^\w.-]/g, ""));
      if (!file.endsWith(".png") || !existsSync(file)) return next();
      res.setHeader("content-type", "image/png");
      createReadStream(file).pipe(res);
    });
  },
  writeBundle(o) {
    cpSync(items, join(o.dir!, "items"), { recursive: true });
  },
});

export default defineConfig({
  base: "./",
  plugins: [react(), borrowItems()],
  server: { port: 5194, strictPort: true, fs: { allow: ["."] } },
  build: { chunkSizeWarningLimit: 4000 },
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
