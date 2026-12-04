import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import process from "node:process";

const page = (path) => fileURLToPath(new URL(path, import.meta.url));
function mpaFallback() {
  return {
    name: "mpa-fallback",
    configureServer(server) {
      return () => {
        server.middlewares.use((req, res, next) => {
          next();
        });
      };
    },
  };
}

export default defineConfig({
  plugins: [react(), mpaFallback()],
  appType: "mpa",
  server: {
    host: true,
    port: 5173,
    watch: { usePolling: true },
    proxy: {
      "/api": process.env.API_PROXY_TARGET || "http://localhost:3000",
    },
  },
  build: {
    rollupOptions: {
      input: {
        home: page("./home/index.html"),
        login: page("./login/index.html"),
        register: page("./register/index.html"),
      },
    },
  },
});
