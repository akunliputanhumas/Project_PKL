import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { onRequestPost as onFonntePost } from "./functions/api/fonnte.js";

function fonnteDevProxyPlugin() {
  const attach = (middlewares) => {
    middlewares.use("/api/fonnte", async (req, res, next) => {
      if (req.method !== "POST") {
        res.statusCode = 405;
        res.setHeader("Content-Type", "application/json; charset=UTF-8");
        res.end(JSON.stringify({ error: "Method not allowed" }));
        return;
      }
      try {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const bodyBuf = Buffer.concat(chunks);
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers || {})) {
          if (typeof v === "string") headers.set(k, v);
          else if (Array.isArray(v)) headers.set(k, v.join(", "));
        }
        const webReq = new Request("http://127.0.0.1/api/fonnte", {
          method: "POST",
          headers,
          body: bodyBuf
        });
        const webRes = await onFonntePost({ request: webReq, env: process.env });
        res.statusCode = webRes.status;
        webRes.headers.forEach((value, key) => res.setHeader(key, value));
        const text = await webRes.text();
        res.end(text);
      } catch (err) {
        next(err);
      }
    });
  };
  return {
    name: "fonnte-api-proxy",
    configureServer(server) { attach(server.middlewares); },
    configurePreviewServer(server) { attach(server.middlewares); }
  };
}

export default defineConfig({
  plugins: [react(), fonnteDevProxyPlugin()],
  base: "./",
  server: {
    host: "127.0.0.1",
    port: 5173
  },
  preview: {
    host: "127.0.0.1",
    port: 4173
  },
  esbuild: {
    drop: ["console", "debugger"]
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/firebase") || id.includes("node_modules/@firebase")) {
            return "firebase-vendor";
          }
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom") || id.includes("node_modules/scheduler")) {
            return "react-vendor";
          }
          return undefined;
        }
      }
    }
  }
});
