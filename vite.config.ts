import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "frontend",
  plugins: [react()],
  base: "/app/",
  server: {
    host: "127.0.0.1",
    port: 4317,
    strictPort: true,
    proxy: {
      "/api": { target: "http://127.0.0.1:4318", changeOrigin: false },
      "/legacy": {
        target: "http://127.0.0.1:4318",
        changeOrigin: false,
        rewrite: (path) => path.replace(/^\/legacy/, "") || "/",
      },
      "/workspace-storage.js": { target: "http://127.0.0.1:4318", changeOrigin: false },
    },
  },
  build: { outDir: "../dist", emptyOutDir: true, sourcemap: true },
});
