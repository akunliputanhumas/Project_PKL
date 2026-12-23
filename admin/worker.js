import { onRequestGet as onGowaGet, onRequestPost as onGowaPost } from "./functions/api/gowa.js";
import { onRequestGet as onFonnteGet, onRequestPost as onFonntePost } from "./functions/api/fonnte.js";
import { onRequestGet as onChatGet, onRequestPost as onChatPost } from "./functions/api/chat.js";
import { onRequestPost as onWebhookPost } from "./functions/api/gowa-webhook.js";
import { onRequestPost as onAiDraftPost } from "./functions/api/ai-draft.js";
import { onRequestPost as onStoragePost, onRequestDelete as onStorageDelete } from "./functions/api/storage.js";

function methodNotAllowed() {
  return new Response(JSON.stringify({ error: "Method not allowed" }), {
    status: 405,
    headers: { "Content-Type": "application/json; charset=UTF-8" }
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === "/api/chat") {
      if (request.method === "GET") return onChatGet({ request, env, ctx });
      if (request.method === "POST") return onChatPost({ request, env, ctx });
      return methodNotAllowed();
    }

    if (pathname === "/api/fonnte") {
      if (request.method === "GET") return onFonnteGet({ request, env, ctx });
      if (request.method === "POST") return onFonntePost({ request, env, ctx });
      return methodNotAllowed();
    }

    if (pathname === "/api/gowa") {
      if (request.method === "GET") return onGowaGet({ request, env, ctx });
      if (request.method === "POST") return onGowaPost({ request, env, ctx });
      return methodNotAllowed();
    }

    if (pathname === "/api/gowa-webhook") {
      if (request.method === "POST") return onWebhookPost({ request, env, ctx });
      return methodNotAllowed();
    }

    if (pathname === "/api/ai-draft") {
      if (request.method === "POST") return onAiDraftPost({ request, env, ctx });
      return methodNotAllowed();
    }

    if (pathname === "/api/storage") {
      if (request.method === "POST") return onStoragePost({ request, env, ctx });
      if (request.method === "DELETE") return onStorageDelete({ request, env, ctx });
      return methodNotAllowed();
    }

    return env.ASSETS.fetch(request);
  }
};
