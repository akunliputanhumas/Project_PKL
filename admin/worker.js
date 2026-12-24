import { onRequestGet as onGowaGet, onRequestPost as onGowaPost } from "./functions/api/gowa.js";
import { onRequestGet as onFonnteGet, onRequestPost as onFonntePost } from "./functions/api/fonnte.js";
import { onRequestGet as onChatGet, onRequestPost as onChatPost } from "./functions/api/chat.js";
import { onRequestPost as onWebhookPost } from "./functions/api/gowa-webhook.js";
import { onRequestPost as onAiDraftPost } from "./functions/api/ai-draft.js";
import { onRequestPost as onStoragePost, onRequestDelete as onStorageDelete } from "./functions/api/storage.js";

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

    if (pathname === "/api/ai-draft") {
      if (request.method === "POST") return withApiSecurityHeaders(await onAiDraftPost({ request, env, ctx }));
      return methodNotAllowed();
    }

    if (pathname === "/api/storage") {
      if (request.method === "POST") return withApiSecurityHeaders(await onStoragePost({ request, env, ctx }));
      if (request.method === "DELETE") return withApiSecurityHeaders(await onStorageDelete({ request, env, ctx }));
      return methodNotAllowed();
    }

    return env.ASSETS.fetch(request);
  }
};
