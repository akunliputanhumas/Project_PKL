import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { onRequestGet as onFonnteGet, onRequestPost as onFonntePost } from "./functions/api/fonnte.js";
import { onRequestGet as onChatGet, onRequestPost as onChatPost } from "./functions/api/chat.js";

function localApiProxyPlugin(localEnv) {
  const runtimeEnv = { ...process.env, ...localEnv };

  const forwardToWorker = (handler, urlPath) => async (req, res, next) => {
    try {
      const method = (req.method || "GET").toUpperCase();
      const chunks = [];
      if (method !== "GET" && method !== "HEAD") {
        for await (const chunk of req) chunks.push(chunk);
      }
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers || {})) {
        if (typeof v === "string") headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(", "));
      }
      const webReq = new Request(`http://127.0.0.1${urlPath}`, {
        method,
        headers,
        body: method !== "GET" && method !== "HEAD" ? Buffer.concat(chunks) : undefined
      });
      const webRes = await handler({ request: webReq, env: runtimeEnv });
      res.statusCode = webRes.status;
      webRes.headers.forEach((value, key) => res.setHeader(key, value));
      res.end(await webRes.text());
    } catch (err) {
      next(err);
    }
  };

  const attach = (middlewares) => {
    middlewares.use("/api/fonnte", (req, res, next) => {
      if (req.method === "GET") return forwardToWorker(onFonnteGet, "/api/fonnte")(req, res, next);
      if (req.method === "POST") return forwardToWorker(onFonntePost, "/api/fonnte")(req, res, next);
      res.statusCode = 405;
      res.setHeader("Content-Type", "application/json; charset=UTF-8");
      res.end(JSON.stringify({ error: "Method not allowed" }));
    });

    middlewares.use("/api/chat", (req, res, next) => {
      if (req.method === "GET") return forwardToWorker(onChatGet, "/api/chat")(req, res, next);
      if (req.method === "POST") return forwardToWorker(onChatPost, "/api/chat")(req, res, next);
      res.statusCode = 405;
      res.setHeader("Content-Type", "application/json; charset=UTF-8");
      res.end(JSON.stringify({ error: "Method not allowed" }));
    });
  };

  return {
    name: "local-worker-api-proxy",
    configureServer(server) { attach(server.middlewares); },
    configurePreviewServer(server) { attach(server.middlewares); }
  };
}

export default defineConfig(({ mode }) => {
  const localEnv = loadEnv(mode || "production", process.cwd(), "");
  return {
    plugins: [react(), localApiProxyPlugin(localEnv)],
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
  };
});
