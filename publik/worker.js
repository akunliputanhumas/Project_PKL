import { onRequestPost as onViewPost } from "./functions/api/view.js";
import { onRequestGet as onBeritaGet } from "./functions/berita/[slug].js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === "/api/view") {
      if (request.method === "POST") {
        return onViewPost({ request, env, ctx });
      }
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json; charset=UTF-8" }
      });
    }

    const beritaMatch = pathname.match(/^\/berita\/([^/]+)\/?$/);
    if (beritaMatch && request.method === "GET") {
      let slug = beritaMatch[1];
      try { slug = decodeURIComponent(slug); } catch {}
      return onBeritaGet({ request, env, ctx, params: { slug } });
    }

    return env.ASSETS.fetch(request);
  }
};
