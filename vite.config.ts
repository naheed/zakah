import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { prerenderPages } from "./apps/web/prerender-plugin";

// Root-level Vite config that wraps apps/web for Lovable Cloud builds
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), prerenderPages(), mode === "development" && componentTagger()].filter(Boolean),
  publicDir: path.resolve(__dirname, "apps/web/public"),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "apps/web/src"),
      "@zakatflow/core": path.resolve(__dirname, "packages/core/src/index.ts"),
      "jay-peg": path.resolve(__dirname, "node_modules/jay-peg/dist/index.cjs"),
      "restructure": path.resolve(__dirname, "node_modules/restructure/dist/main.cjs"),
    },
  },
  test: {
    // Each package runs with its own test settings
    projects: ["packages/core", "apps/web", "apps/mcp-server", "apps/chatgpt-widget", { test: { name: "scripts", include: ["scripts/**/*.test.mjs"] } }],
  },
}));
