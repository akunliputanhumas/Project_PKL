import { onRequestGet as onGowaGet, onRequestPost as onGowaPost } from "./functions/api/gowa.js";
import { onRequestGet as onFonnteGet, onRequestPost as onFonntePost } from "./functions/api/fonnte.js";
import { onRequestGet as onChatGet, onRequestPost as onChatPost } from "./functions/api/chat.js";
import { onRequestPost as onWebhookPost } from "./functions/api/gowa-webhook.js";
import { onRequestGet as onStorageGet, onRequestPost as onStoragePost, onRequestDelete as onStorageDelete } from "./functions/api/storage.js";

function withApiSecurityHeaders(res) {
  const headers = new Headers(res.headers);
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  headers.set("X-Frame-Options", "DENY");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers
  });
}

function methodNotAllowed() {
  return withApiSecurityHeaders(
    new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json; charset=UTF-8" }
    })
  );
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === "/api/chat") {
      if (request.method === "GET") return withApiSecurityHeaders(await onChatGet({ request, env, ctx }));
      if (request.method === "POST") return withApiSecurityHeaders(await onChatPost({ request, env, ctx }));
      return methodNotAllowed();
    }

    if (pathname === "/api/fonnte") {
      if (request.method === "GET") return withApiSecurityHeaders(await onFonnteGet({ request, env, ctx }));
      if (request.method === "POST") return withApiSecurityHeaders(await onFonntePost({ request, env, ctx }));
      return methodNotAllowed();
    }

    if (pathname === "/api/gowa") {
      if (request.method === "GET") return withApiSecurityHeaders(await onGowaGet({ request, env, ctx }));
      if (request.method === "POST") return withApiSecurityHeaders(await onGowaPost({ request, env, ctx }));
      return methodNotAllowed();
    }

    if (pathname === "/api/gowa-webhook") {
      if (request.method === "POST") return withApiSecurityHeaders(await onWebhookPost({ request, env, ctx }));
      return methodNotAllowed();
    }

    if (pathname === "/api/storage") {
      if (request.method === "GET") return withApiSecurityHeaders(await onStorageGet({ request, env, ctx }));
      if (request.method === "POST") return withApiSecurityHeaders(await onStoragePost({ request, env, ctx }));
      if (request.method === "DELETE") return withApiSecurityHeaders(await onStorageDelete({ request, env, ctx }));
      return methodNotAllowed();
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(controller, env, ctx) {
    const runKeepAlive = async () => {
      const supabaseUrl = String(env.SUPABASE_URL || "https://cjneihxnqxfjsqhfghkw.supabase.co")
        .trim()
        .replace(/\/+$/g, "");
      const bucket = String(env.SUPABASE_BUCKET || "foto-dewan").trim();
      const apiKey = String(
        env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_ANON_KEY || ""
      ).trim();

      if (!supabaseUrl) {
        console.log(JSON.stringify({ event: "supabase_keepalive", skipped: true, reason: "no_supabase_url" }));
        return;
      }

      const authHeaders = apiKey
        ? (apiKey.startsWith("sb_") ? { apikey: apiKey } : { apikey: apiKey, Authorization: `Bearer ${apiKey}` })
        : {};

      const pingEndpoint = async (url, method = "GET") => {
        try {
          const res = await fetch(url, {
            method,
            headers: authHeaders,
            signal: AbortSignal.timeout(8000)
          });
          await res.body?.cancel?.().catch(() => {});
          return { status: res.status, ok: res.status > 0 && res.status < 500 };
        } catch (err) {
          return { status: 0, ok: false, error: String(err?.message || "timeout").slice(0, 120) };
        }
      };

      const restUrl = `${supabaseUrl}/rest/v1/`;
      const storageUrl = apiKey
        ? `${supabaseUrl}/storage/v1/bucket/${encodeURIComponent(bucket)}`
        : `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/`;

      const [restRes, storageRes] = await Promise.all([
        pingEndpoint(restUrl, "HEAD"),
        pingEndpoint(storageUrl, "GET")
      ]);

      console.log(
        JSON.stringify({
          event: "supabase_keepalive",
          cron: controller?.cron || "manual",
          scheduledTime: controller?.scheduledTime || Date.now(),
          restStatus: restRes.status,
          storageStatus: storageRes.status,
          ok: restRes.ok || storageRes.ok
        })
      );
    };

    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(runKeepAlive());
    } else {
      await runKeepAlive();
    }
  }
};
