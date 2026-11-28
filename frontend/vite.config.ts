import solid from "@solidjs/vite-plugin"
import { defineConfig } from "vite"

export default defineConfig(({ command }) => ({
  plugins: [solid()],
  base: command === "build" ? "/static/app/" : "/",
  optimizeDeps: {
    exclude: ["@ui-sdk/core"],
  },
  css: {
    transformer: "lightningcss",
  },
  build: {
    outDir: "../assets/static/app",
    emptyOutDir: true,
    cssMinify: "lightningcss",
    target: "esnext",
    sourcemap: false,
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:5150",
      "/static": "http://127.0.0.1:5150",
    },
  },
}))
