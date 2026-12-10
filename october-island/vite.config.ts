import path from "node:path";
import url from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

export default defineConfig({
  root: __dirname,
  base: "/october-island/",
  cacheDir: path.resolve(__dirname, "../node_modules/.vite-island"),
  plugins: [
    react(),
    {
      name: "fix-same-origin-crossorigin",
      apply: "build",
      transformIndexHtml: {
        order: "post",
        handler(html: string): string {
          return html
            .replace(/(<script\b[^>]*?)\s+crossorigin(?=(?:\s|>))/gi, "$1")
            .replace(/(<link\b[^>]*?rel=["'](?:stylesheet|modulepreload)["'][^>]*?)\s+crossorigin(?=(?:\s|>))/gi, "$1");
        },
      },
    },
  ],
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
    hmr: false,
  },
  build: {
    outDir: path.resolve(__dirname, "../dist/october-island"),
    target: "es2022",
    emptyOutDir: true,
  },
});
