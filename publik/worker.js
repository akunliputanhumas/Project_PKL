import { onRequestPost as onViewPost } from "./functions/api/view.js";
import { onRequestGet as onBeritaGet } from "./functions/berita/[slug].js";

const PUBLIC_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://*.firebaseapp.com https://*.supabase.co; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";

function withSecurityHeaders(res, { isHtml = false } = {}) {
  const headers = new Headers(res.headers);
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  headers.set("X-Frame-Options", "DENY");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  if (isHtml && !headers.has("Content-Security-Policy")) {
    headers.set("Content-Security-Policy", PUBLIC_CSP);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === "/api/view") {
      if (request.method === "POST") {
        return withSecurityHeaders(await onViewPost({ request, env, ctx }));
      }
      return withSecurityHeaders(
        new Response(JSON.stringify({ error: "Method not allowed" }), {
          status: 405,
          headers: { "Content-Type": "application/json; charset=UTF-8" }
        })
      );
    }

    const beritaMatch = pathname.match(/^\/berita\/([^/]+)\/?$/);
    if (beritaMatch && request.method === "GET") {
      let slug = beritaMatch[1];
      try { slug = decodeURIComponent(slug); } catch {}
      return withSecurityHeaders(await onBeritaGet({ request, env, ctx, params: { slug } }), { isHtml: true });
    }

    return env.ASSETS.fetch(request);
  }
};
