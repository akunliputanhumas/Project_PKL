import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { onRequestGet as onFonnteGet, onRequestPost as onFonntePost } from "./functions/api/fonnte.js";
import { onRequestGet as onChatGet, onRequestPost as onChatPost } from "./functions/api/chat.js";
import { onRequestGet as onStorageGet, onRequestPost as onStoragePost, onRequestDelete as onStorageDelete } from "./functions/api/storage.js";

const ADMIN_DIR = path.dirname(fileURLToPath(import.meta.url));
const SKIP_HEADERS = new Set(["host", "connection", "keep-alive", "transfer-encoding", "upgrade", "content-length"]);

function localApiProxyPlugin(localEnv) {
  const runtimeEnv = { ...process.env, ...localEnv };
  const chatConfigured = String(runtimeEnv.GEMINI_API_KEY || "").trim().length >= 10;
  const chatModel = String(runtimeEnv.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const waConfigured = String(runtimeEnv.FONNTE_TOKEN || "").trim().length >= 8;
  const storageConfigured = String(runtimeEnv.SUPABASE_SECRET_KEY || runtimeEnv.SUPABASE_SERVICE_ROLE_KEY || "").trim().length >= 20;

  const forwardToWorker = (handler, urlPath) => async (req, res, next) => {
    try {
      const method = (req.method || "GET").toUpperCase();
      const chunks = [];
      if (method !== "GET" && method !== "HEAD") {
        for await (const chunk of req) chunks.push(chunk);
      }
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers || {})) {
        if (SKIP_HEADERS.has(k.toLowerCase())) continue;
        if (typeof v === "string") headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(", "));
      }
      const parsedReqUrl = new URL(req.url || "/", "http://127.0.0.1");
      const fullPath = `${urlPath}${parsedReqUrl.search || ""}`;
      const webReq = new Request(`http://127.0.0.1${fullPath}`, {
        method,
        headers,
        body: method !== "GET" && method !== "HEAD" ? Buffer.concat(chunks) : undefined
      });
      const webRes = await handler({ request: webReq, env: runtimeEnv });
      res.statusCode = webRes.status;
      webRes.headers.forEach((value, key) => res.setHeader(key, value));
      const outBuf = Buffer.from(await webRes.arrayBuffer());
      res.end(outBuf);
    } catch (err) {
      next(err);
    }
  };

  const attach = (middlewares) => {
    console.info(`[admin-backend] /api/chat configured=${chatConfigured} (model=${chatModel}) | /api/fonnte configured=${waConfigured} | /api/storage configured=${storageConfigured}`);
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

    middlewares.use("/api/storage", (req, res, next) => {
      if (req.method === "GET") return forwardToWorker(onStorageGet, "/api/storage")(req, res, next);
      if (req.method === "POST") return forwardToWorker(onStoragePost, "/api/storage")(req, res, next);
      if (req.method === "DELETE") return forwardToWorker(onStorageDelete, "/api/storage")(req, res, next);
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
  const localEnv = loadEnv(mode || "production", ADMIN_DIR, "");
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
