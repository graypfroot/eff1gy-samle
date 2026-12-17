import react from "@vitejs/plugin-react";
import { copyFileSync, createReadStream, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const here = import.meta.dirname;
const sprites = join(here, "eff1gy", "public", "sprites");

const borrow = (): Plugin => ({
  name: "borrow",
  configureServer(server) {
    for (const [at, dir, type] of [["/sprites", sprites, "image/png"], ["/moving", join(here, "moving"), "video/webm"]] as const) {
      server.middlewares.use(at, (req, res, next) => {
        const name = (req.url ?? "").split("?")[0];
        const file = join(dir, name);
        if (!/^(\/\w+)?\/\w+\.(png|webm)$/.test(name) || !existsSync(file)) return next();
        res.setHeader("content-type", type);
        createReadStream(file).pipe(res);
      });
    }
  },
  writeBundle(o) {
    const to = join(o.dir!, "sprites");
    mkdirSync(to, { recursive: true });
    for (const f of readdirSync(sprites)) if (f.endsWith(".png")) copyFileSync(join(sprites, f), join(to, f));
    copyFileSync(join(here, "eff1gy", "public", "font-licenses.txt"), join(o.dir!, "font-licenses.txt"));
  },
});

export default defineConfig({
  base: "./",
  plugins: [react(), borrow()],
  server: { port: 5194, strictPort: true, fs: { allow: ["."] } },
  build: { chunkSizeWarningLimit: 4000 },
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
