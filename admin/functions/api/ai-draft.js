function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "Cache-Control": "no-store"
    }
  });
}

async function verifyFirebaseOperator(idToken, firebaseApiKey) {
  if (!idToken || !firebaseApiKey) return null;
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken })
    }
  );
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const user = Array.isArray(data?.users) ? data.users[0] : null;
  if (!user || !user.email || user.disabled) return null;
  return { uid: user.localId, email: user.email };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const geminiKey = String(env.GEMINI_API_KEY || "").trim();
  const firebaseApiKey = String(env.FIREBASE_WEB_API_KEY || "").trim();

  if (!geminiKey || !firebaseApiKey) {
    return jsonResponse({ error: "GEMINI_API_KEY belum dikonfigurasi pada server." }, 503);
  }

  const authHeader = String(request.headers.get("Authorization") || "");
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const operator = await verifyFirebaseOperator(token, firebaseApiKey);
  if (!operator) {
    return jsonResponse({ error: "Sesi operator tidak valid atau telah berakhir." }, 401);
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return jsonResponse({ error: "Data poin 5W+1H tidak valid." }, 400);
  }

  const poinUtama = String(body.poinUtama || "").trim().slice(0, 2500);
  const narasumber = String(body.narasumber || "").trim().slice(0, 400);
  const kutipan = String(body.kutipan || "").trim().slice(0, 800);
  const rubrik = String(body.rubrik || "Paripurna").trim().slice(0, 120);
  const lokasi = String(body.lokasi || "Gedung DPRD Kabupaten Brebes").trim().slice(0, 250);
  const tanggal = String(body.tanggal || "").trim().slice(0, 30);

  if (poinUtama.length < 15) {
    return jsonResponse({ error: "Masukkan poin utama kegiatan minimal 15 karakter." }, 400);
  }

  const prompt = [
    "Anda adalah editor berita resmi Bagian Humas Sekretariat DPRD Kabupaten Brebes.",
    "Susun draf berita resmi dalam bahasa Indonesia baku bergaya jurnalistik piramida terbalik berdasarkan fakta berikut (JANGAN mengarang fakta, angka, atau nama yang tidak ada di input):",
    `- Rubrik: ${rubrik}`,
    `- Tanggal: ${tanggal || "Hari ini"}`,
    `- Lokasi: ${lokasi}`,
    `- Narasumber / Pihak Hadir: ${narasumber || "Pimpinan dan Anggota DPRD Kabupaten Brebes"}`,
    `- Poin Utama / Hasil Kegiatan: ${poinUtama}`,
    kutipan ? `- Kutipan Langsung: "${kutipan}"` : "",
    "",
    'Kembalikan HANYA JSON murni tanpa markdown codefence dengan struktur: {"judul":"...","subJudul":"...","ringkasan":"...","isiBeritaHtml":"<p><strong>BREBES</strong> — ...</p>..."}',
    "Tag HTML yang diizinkan di isiBeritaHtml hanya <p>, <strong>, <em>, <h2>, <blockquote>, <ul>, <li>."
  ].filter(Boolean).join("\n");

  const model = String(env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.35,
        responseMimeType: "application/json"
      }
    })
  });

  if (!res.ok) {
    return jsonResponse({ error: `Layanan AI tidak merespons (HTTP ${res.status}).` }, 502);
  }

  const raw = await res.json().catch(() => null);
  const textOut = raw?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  let draft = null;
  try {
    draft = JSON.parse(textOut);
  } catch {
    return jsonResponse({ error: "Format respons AI tidak valid." }, 502);
  }

  return jsonResponse({
    ok: true,
    source: "gemini",
    draft: {
      judul: String(draft?.judul || "").trim().slice(0, 280),
      subJudul: String(draft?.subJudul || "").trim().slice(0, 280),
      ringkasan: String(draft?.ringkasan || "").trim().slice(0, 500),
      isiBeritaHtml: String(draft?.isiBeritaHtml || "").trim().slice(0, 20000)
    }
  }, 200);
}
