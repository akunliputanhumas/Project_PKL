const PROJECT_ID = "liputanhumasdandaftarhadir";
const ORG_NAME = "DPRD Kabupaten Brebes";

function escAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function readStr(fields, key) {
  const f = fields && fields[key];
  return f && typeof f.stringValue === "string" ? f.stringValue.trim() : "";
}

function stripHtml(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function onRequestGet(context) {
  const { request, params, env } = context;
  const slug = String(params.slug || "").trim();
  const url = new URL(request.url);
  const indexUrl = new URL("/index.html", url.origin);

  const assetRes = await env.ASSETS.fetch(indexUrl);
  let html = await assetRes.text();
  html = html.replace(/(href|src)="\.\//g, '$1="/');

  if (!slug || !/^[a-z0-9][a-z0-9_-]{0,127}$/.test(slug)) {
    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=UTF-8" }
    });
  }

  try {
    const apiUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/jadwal_liputan/${encodeURIComponent(slug)}`;
    const docRes = await fetch(apiUrl);
    if (docRes.ok) {
      const json = await docRes.json();
      const fields = json && json.fields ? json.fields : null;
      const status = readStr(fields, "status");
      if (fields && status === "Publikasi") {
        const title = readStr(fields, "judul") || ORG_NAME;
        const ringkasan = readStr(fields, "ringkasan") || stripHtml(readStr(fields, "isiBeritaHtml"));
        const desc = (ringkasan || `Berita resmi ${ORG_NAME}`).slice(0, 220);
        const rawImage = readStr(fields, "thumbnailUrl");
        const image = rawImage.startsWith("https://") ? rawImage : "";
        const canonical = `${url.origin}/berita/${encodeURIComponent(slug)}`;

        const metaTags = [
          `<title>${escAttr(title)} — ${ORG_NAME}</title>`,
          `<meta name="description" content="${escAttr(desc)}" />`,
          `<meta property="og:site_name" content="${ORG_NAME}" />`,
          `<meta property="og:type" content="article" />`,
          `<meta property="og:url" content="${escAttr(canonical)}" />`,
          `<meta property="og:title" content="${escAttr(title)}" />`,
          `<meta property="og:description" content="${escAttr(desc)}" />`,
          image ? `<meta property="og:image" content="${escAttr(image)}" />` : "",
          `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />`,
          `<meta name="twitter:title" content="${escAttr(title)}" />`,
          `<meta name="twitter:description" content="${escAttr(desc)}" />`,
          image ? `<meta name="twitter:image" content="${escAttr(image)}" />` : ""
        ]
          .filter(Boolean)
          .join("\n  ");

        html = html
          .replace(/<title>[\s\S]*?<\/title>/i, "")
          .replace(/<meta\s+(?:name="description"|property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\s*/gi, "")
          .replace("</head>", `  ${metaTags}\n</head>`);
      }
    }
  } catch {}

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=UTF-8",
      "Cache-Control": "public, max-age=120, s-maxage=300"
    }
  });
}
