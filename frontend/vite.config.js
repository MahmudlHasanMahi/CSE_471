import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import process from "node:process";

const page = (path) => fileURLToPath(new URL(path, import.meta.url));

// Multi-page app sections that own client-side routes.
const MPA_PAGES = ["home", "login", "register", "community", "seller"];

// In MPA mode Vite has no SPA history fallback, so deep links like
// /community/price-trends would 404. Rewrite them to the page's index.html
// and let the in-app router (react-router) handle the rest.
function mpaFallback() {
  const rewrite = (req, _res, next) => {
    const rawUrl = req.url ?? "/";
    const queryIndex = rawUrl.indexOf("?");
    const pathname = queryIndex === -1 ? rawUrl : rawUrl.slice(0, queryIndex);
    const query = queryIndex === -1 ? "" : rawUrl.slice(queryIndex);

    // Let Vite internals, assets, and any path with a file extension through.
    if (
      pathname.startsWith("/@") ||
      pathname.startsWith("/__") ||
      pathname.startsWith("/api") ||
      /\.[a-zA-Z0-9]+$/.test(pathname)
    ) {
      return next();
    }

    const segments = pathname.split("/").filter(Boolean);
    if (segments.length === 0) return next(); // site root

    const [section, ...rest] = segments;
    if (!MPA_PAGES.includes(section)) return next();
    const sourceDirectory = section === "seller" ? "Seller" : section;

    if (rest.length === 1 && rest[0] === "index.html") {
      if (sourceDirectory !== section)
        req.url = `/${sourceDirectory}/index.html${query}`;
      return next();
    }

    req.url = `/${sourceDirectory}/index.html${query}`;
    return next();
  };

  return {
    name: "mpa-fallback",
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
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
      "/auth": process.env.AUTH_PROXY_TARGET || "http://localhost:3001",
    },
  },
  build: {
    rollupOptions: {
      input: {
        index: page("./index.html"),
        home: page("./home/index.html"),
        login: page("./login/index.html"),
        register: page("./register/index.html"),
        community: page("./community/index.html"),
        seller: page("./seller/index.html"),
      },
    },
  },
});
