import { getChatbotConfig } from "./config.js";
import { htmlToPlainText, countWords } from "../editor/sanitize.js";

const ID_DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const ID_MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

function fmtDate(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso || "hari ini";
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return `${ID_DAYS[d.getDay()]}, ${d.getDate()} ${ID_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function buildSystemPrompt(store, composerCtx) {
  const dewan = (store?.getDewan?.() || []).filter((d) => d.aktif !== false);
  const pimpinan = dewan
    .filter((d) => /ketua dprd|wakil ketua dprd/i.test(d.jabatan || ""))
    .map((d) => `${d.nama} (${d.jabatan}, ${d.fraksi})`)
    .join("; ");
  const items = store?.getItems?.() || [];
  const publishedCount = items.filter((i) => i.status === "Publikasi").length;
  const scheduledCount = items.filter((i) => i.status !== "Publikasi").length;

  let draftBlock = "Saat ini admin tidak sedang membuka editor berita.";
  if (composerCtx?.isOpen) {
    const d = composerCtx.getDraft();
    const plain = htmlToPlainText(d.isiBeritaHtml || "");
    draftBlock = [
      "Admin sedang membuka editor berita dengan data saat ini:",
      `- Judul: ${d.judul || "(kosong)"}`,
      `- Rubrik: ${d.kategori || "-"}`,
      `- Tanggal & Jam: ${d.tanggal || "-"} ${d.waktu || ""}`,
      `- Lokasi: ${d.lokasi || "-"}`,
      `- Jumlah kata isi: ${countWords(d.isiBeritaHtml || "")} kata`,
      plain ? `- Cuplikan isi: ${plain.slice(0, 700)}` : "- Isi naskah masih kosong."
    ].join("\n");
  }

  return [
    "Anda adalah Chatbot Redaksi Humas Sekretariat DPRD Kabupaten Brebes.",
    "Jawab dalam Bahasa Indonesia yang ringkas, jelas, profesional, dan langsung bisa dipakai redaksi (tanpa basa-basi berlebih).",
    `Data live: ${dewan.length} anggota DPRD aktif, ${publishedCount} berita terpublikasi, ${scheduledCount} jadwal terjadwal.`,
    pimpinan ? `Pimpinan DPRD Brebes: ${pimpinan}.` : "",
    draftBlock
  ].filter(Boolean).join("\n");
}

async function callRemoteProvider(cfg, message, history, systemPrompt) {
  const recentHistory = (history || []).slice(-8);
  if (cfg.provider === "gemini") {
    const model = encodeURIComponent(cfg.model || "gemini-2.5-flash");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
    const contents = [
      ...recentHistory.map((m) => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: String(m.text || "") }]
      })),
      { role: "user", parts: [{ text: message }] }
    ];
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents
      })
    });
    if (!res.ok) {
      if (res.status === 429) {
        throw new Error("Batas permintaan gratis Gemini API tercapai sementara (429). Tunggu beberapa detik atau ganti ke model gemini-2.5-flash-lite.");
      }
      if (res.status === 400 || res.status === 403) {
        throw new Error(`API Key Gemini tidak valid atau ditolak (${res.status}). Pastikan salin kunci dari Google AI Studio tanpa spasi.`);
      }
      if (res.status === 404) {
        throw new Error("Model Gemini tidak ditemukan (404). Pilih model gemini-2.5-flash di pengaturan chatbot.");
      }
      throw new Error(`Gemini API gagal (${res.status}). Periksa API Key atau model di pengaturan chatbot.`);
    }
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("").trim();
    if (!text) throw new Error("Respons dari Gemini API kosong.");
    return text;
  }

  if (cfg.provider === "openai") {
    const base = (cfg.endpoint || "https://api.openai.com/v1").replace(/\/+$/, "");
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`
      },
      body: JSON.stringify({
        model: cfg.model || "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          ...recentHistory.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: String(m.text || "") })),
          { role: "user", content: message }
        ]
      })
    });
    if (!res.ok) throw new Error(`API gagal (${res.status}). Periksa API Key atau endpoint di pengaturan chatbot.`);
    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("Respons API kosong.");
    return text;
  }

  return "";
}

function findMatchingDewan(query, dewanList) {
  const q = String(query || "").toLowerCase();
  const active = dewanList.filter((d) => d && d.aktif !== false);

  const komisiMatch = q.match(/komisi\s*(iv|iii|ii|i|1|2|3|4)\b/i);
  if (komisiMatch) {
    const map = { "1": "komisi i", "2": "komisi ii", "3": "komisi iii", "4": "komisi iv" };
    const key = map[komisiMatch[1].toLowerCase()] || `komisi ${komisiMatch[1].toLowerCase()}`;
    const inKomisi = active.filter((d) => String(d.komisi || "").toLowerCase().startsWith(key));
    if (/ketua/.test(q)) {
      return inKomisi.filter((d) => /ketua/i.test(d.jabatan || ""));
    }
    return inKomisi;
  }

  if (/pimpinan\s+dprd|ketua\s+dprd|wakil\s+ketua\s+dprd/.test(q)) {
    const leaders = active.filter((d) => /ketua dprd/i.test(d.jabatan || ""));
    if (/wakil/.test(q)) return leaders.filter((d) => /wakil/i.test(d.jabatan || ""));
    if (/ketua\s+dprd/.test(q) && !/pimpinan/.test(q)) return leaders.filter((d) => /^ketua dprd/i.test(d.jabatan || ""));
    return leaders;
  }

  const fraksiMatch = q.match(/fraksi\s+([a-z\s-]+)/i);
  if (fraksiMatch) {
    const fk = fraksiMatch[1].replace(/\?.*$/, "").trim();
    if (fk.length >= 2) {
      return active.filter((d) => String(d.fraksi || "").toLowerCase().includes(fk));
    }
  }

  const stop = new Set(["siapa", "anggota", "dewan", "dprd", "brebes", "cari", "nama", "fraksi", "komisi", "dari", "yang", "apa", "di", "itu", "tolong", "tampilkan", "daftar"]);
  const tokens = q.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((t) => t.length >= 3 && !stop.has(t));
  if (tokens.length > 0) {
    return active.filter((d) => {
      const hay = `${d.nama} ${d.jabatan} ${d.komisi} ${d.fraksi}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
  }
  return [];
}

function runBuiltInAssistant(message, store, composerCtx) {
  const raw = String(message || "").trim();
  const q = raw.toLowerCase();
  const dewanList = store?.getDewan?.() || [];
  const items = store?.getItems?.() || [];
  const draft = composerCtx?.isOpen ? composerCtx.getDraft() : null;
  const actions = [];

  // 1. Review / audit current draft
  if (/(cek|review|evaluasi|periksa|kelengkapan|kurang).*(naskah|berita|draf|tulisan|artikel)|kelengkapan/.test(q)) {
    if (!draft) {
      return {
        text: "Buka halaman Tulis atau Sunting Berita terlebih dahulu agar saya bisa memeriksa isi naskah Anda.",
        actions: []
      };
    }
    const plain = htmlToPlainText(draft.isiBeritaHtml || "");
    const words = countWords(draft.isiBeritaHtml || "");
    const issues = [];
    const passed = [];
    if ((draft.judul || "").trim().length < 8) issues.push("Judul berita belum diisi atau masih terlalu singkat.");
    else passed.push(`Judul sudah terisi (${draft.judul.trim().length} karakter).`);

    if (!draft.thumbnailUrl) issues.push("Foto utama belum diunggah (wajib untuk publikasi).");
    else passed.push("Foto utama sudah terpasang.");

    if (words < 40) issues.push(`Isi naskah baru ${words} kata. Idealnya minimal 80–150 kata untuk berita kegiatan.`);
    else passed.push(`Panjang naskah ${words} kata (±${Math.max(1, Math.ceil(words / 180))} menit baca).`);

    if (!/^brebes\s*[—–-]/i.test(plain)) issues.push("Belum memakai dateline kota di awal paragraf (contoh: BREBES — ...).");
    if (!/<blockquote/i.test(draft.isiBeritaHtml || "") && !/[“"]/.test(plain)) {
      issues.push("Belum ada kutipan langsung narasumber/pimpinan rapat.");
    }
    if (!draft.penulis || !draft.editor) issues.push("Nama Penulis atau Editor di panel kanan belum lengkap.");

    const lines = [
      issues.length === 0
        ? "Naskah Anda sudah lengkap dan siap dipratinjau untuk publikasi."
        : `Hasil pemeriksaan naskah (${words} kata):`,
      ...issues.map((x) => `• Perlu dilengkapi: ${x}`),
      ...passed.slice(0, 3).map((x) => `✓ ${x}`)
    ];
    return { text: lines.join("\n"), actions: [] };
  }

  // 2. Summarize current draft into ringkasan
  if (/(ringkas|ringkasan|lead\s*singkat|rangkum|excerpt)/.test(q)) {
    if (!draft) {
      return { text: "Buka editor berita terlebih dahulu untuk membuat ringkasan dari naskah aktif.", actions: [] };
    }
    const plain = htmlToPlainText(draft.isiBeritaHtml || "");
    if (plain.length < 30) {
      return { text: "Isi naskah masih kosong atau terlalu singkat untuk diringkas. Tulis minimal 1 paragraf dulu.", actions: [] };
    }
    const clean = plain.replace(/^BREBES\s*[—–-]\s*/i, "");
    const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
    const summary = (sentences.slice(0, 2).join(" ") || clean).slice(0, 260).trim();
    actions.push({ type: "set-summary", label: "Terapkan ke Ringkasan", value: summary });
    actions.push({ type: "copy", label: "Salin", value: summary });
    return { text: `Usulan ringkasan dari naskah aktif:\n\n${summary}`, actions };
  }

  // 3. Headline alternatives
  if (/(judul|headline|tajuk).*(alternatif|saran|buat|rekomendasi)|saran\s+judul|buat.*judul/.test(q)) {
    if (!draft) {
      return { text: "Buka halaman Tulis / Sunting Berita agar saya bisa menyusun alternatif judul sesuai topik berita Anda.", actions: [] };
    }
    const baseTopic = (draft.judul || htmlToPlainText(draft.isiBeritaHtml || "").slice(0, 90) || `Kegiatan ${draft.kategori || "DPRD Kabupaten Brebes"}`)
      .replace(/^BREBES\s*[—–-]\s*/i, "")
      .replace(/\.$/, "")
      .trim();
    const rubrik = draft.kategori || "DPRD Kabupaten Brebes";
    const opts = [
      `DPRD Kabupaten Brebes Gelar ${rubrik}: ${baseTopic.slice(0, 85)}`,
      `${rubrik} DPRD Brebes Bahas ${baseTopic.replace(/^DPRD\s+(Kabupaten\s+)?Brebes\s+/i, "").slice(0, 90)}`,
      `Fokus ${rubrik}: ${baseTopic.slice(0, 95)}`
    ];
    opts.forEach((opt, i) => actions.push({ type: "set-title", label: `Pakai Judul ${i + 1}`, value: opt }));
    return {
      text: `Berikut 3 alternatif judul berdasarkan konteks draf saat ini:\n1. ${opts[0]}\n2. ${opts[1]}\n3. ${opts[2]}`,
      actions
    };
  }

  // 4. Opening paragraph / lead
  if (/(lead|pembuka|paragraf\s+awal|paragraf\s+pertama|mulai\s+naskah)/.test(q)) {
    const judul = draft?.judul?.trim() || "agenda kegiatan kedewanan";
    const lokasi = draft?.lokasi?.trim() || "Gedung DPRD Kabupaten Brebes";
    const rubrik = draft?.kategori?.trim() || "Rapat Paripurna";
    const tgl = fmtDate(draft?.tanggal || "");
    const leadText = `BREBES — Dewan Perwakilan Rakyat Daerah (DPRD) Kabupaten Brebes melalui ${rubrik} melaksanakan kegiatan terkait ${judul} di ${lokasi}, ${tgl}.`;
    const leadHtml = `<p><strong>BREBES</strong> — Dewan Perwakilan Rakyat Daerah (DPRD) Kabupaten Brebes melalui ${esc(rubrik)} melaksanakan kegiatan terkait ${esc(judul)} di ${esc(lokasi)}, ${esc(tgl)}.</p>`;
    if (draft) actions.push({ type: "insert-html", label: "Sisipkan ke Naskah", value: leadHtml });
    actions.push({ type: "copy", label: "Salin", value: leadText });
    return { text: `Paragraf pembuka sesuai metadata draf:\n\n${leadText}`, actions };
  }

  // 5. WhatsApp share message
  if (/(pesan\s+wa|whatsapp|broadcast|caption\s+wa)/.test(q)) {
    if (!draft) {
      return { text: "Buka berita yang ingin dibagikan di editor agar saya bisa menyusun teks pesan WhatsApp-nya.", actions: [] };
    }
    const plain = htmlToPlainText(draft.isiBeritaHtml || "").slice(0, 180);
    const waText = [
      `*${draft.judul || "Publikasi Berita DPRD Kabupaten Brebes"}*`,
      `${draft.kategori || "Berita"} · ${fmtDate(draft.tanggal)}`,
      "",
      draft.ringkasan || plain || "Kegiatan resmi DPRD Kabupaten Brebes.",
      "",
      "— Humas Sekretariat DPRD Kabupaten Brebes"
    ].join("\n");
    actions.push({ type: "copy", label: "Salin Pesan WA", value: waText });
    return { text: waText, actions };
  }

  // 6. Schedule & Agenda queries
  if (/(jadwal|agenda|liputan).*(hari ini|besok|minggu|terdekat|aktif|mendatang)|daftar\s+jadwal/.test(q)) {
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = items
      .filter((it) => it.status !== "Publikasi" && (it.tanggal || "") >= today)
      .sort((a, b) => `${a.tanggal} ${a.waktu}`.localeCompare(`${b.tanggal} ${b.waktu}`))
      .slice(0, 6);
    if (!upcoming.length) {
      return { text: "Belum ada jadwal liputan terjadwal mulai hari ini ke depan.", actions: [] };
    }
    const listText = upcoming
      .map((it, idx) => `${idx + 1}. ${it.judul} (${it.tanggal}, ${it.waktu || "-"} WIB · ${it.lokasi || "-"} · PIC: ${it.pic || "-"})`)
      .join("\n");
    return { text: `Jadwal liputan mendatang (${upcoming.length} agenda):\n${listText}`, actions: [] };
  }

  // 7. Stats / Rekap
  if (/(statistik|berapa|jumlah|total|rekap)/.test(q) && /(berita|liputan|dewan|anggota|publikasi)/.test(q)) {
    const pub = items.filter((i) => i.status === "Publikasi").length;
    const sch = items.filter((i) => i.status !== "Publikasi").length;
    const activeDewan = dewanList.filter((d) => d.aktif !== false).length;
    return {
      text: `Ringkasan data database saat ini:\n• Berita Terpublikasi: ${pub}\n• Jadwal Liputan Terjadwal: ${sch}\n• Anggota DPRD Aktif: ${activeDewan} orang`,
      actions: []
    };
  }

  // 8. Member lookup from live 50-Dewan Firestore database
  if (/(siapa|ketua|wakil|komisi|fraksi|anggota|dewan|cari)/.test(q)) {
    const matched = findMatchingDewan(raw, dewanList);
    if (matched.length > 0) {
      const shown = matched.slice(0, 8);
      const lines = shown.map((d) => `• ${d.nama} — ${d.jabatan || "Anggota"} (${d.komisi || "-"}, ${d.fraksi || "-"})`);
      if (draft && shown.length <= 3) {
        shown.forEach((d) => {
          const label = `${d.nama} (${d.jabatan || "Anggota"})`;
          actions.push({ type: "insert-html", label: `Sisipkan ${d.nama.split(",")[0]}`, value: `${esc(label)} ` });
        });
      }
      const more = matched.length > shown.length ? `\n...dan ${matched.length - shown.length} anggota lainnya.` : "";
      return { text: `Ditemukan ${matched.length} anggota DPRD Kabupaten Brebes:\n${lines.join("\n")}${more}`, actions };
    }
  }

  // 9. Default helpful response
  return {
    text: [
      "Saya siap membantu pekerjaan redaksi Anda. Contoh perintah yang bisa dicoba:",
      "• \"Cek kelengkapan naskah saya\"",
      "• \"Buat ringkasan berita ini\"",
      "• \"Buat paragraf pembuka\"",
      "• \"Saran alternatif judul\"",
      "• \"Siapa Ketua Komisi III?\" atau \"Daftar Fraksi PKB\"",
      "• \"Jadwal liputan terdekat\"",
      "",
      "Untuk percakapan AI penuh (parafrase bebas/penulisan panjang), klik ikon pengaturan di pojok kanan atas panel ini untuk menambahkan API Key Gemini atau OpenAI."
    ].join("\n"),
    actions: []
  };
}

export async function askRedaksiChatbot({ message, history = [], store, composerContext = null }) {
  const cfg = getChatbotConfig();
  if (cfg.provider !== "builtin" && cfg.apiKey) {
    const systemPrompt = buildSystemPrompt(store, composerContext);
    const reply = await callRemoteProvider(cfg, message, history, systemPrompt);
    const actions = [];
    if (composerContext?.isOpen && reply.length >= 25) {
      const html = reply
        .split(/\n{2,}/)
        .map((p) => `<p>${esc(p.trim()).replace(/\n/g, "<br>")}</p>`)
        .join("");
      actions.push({ type: "insert-html", label: "Sisipkan ke Naskah", value: html });
    }
    actions.push({ type: "copy", label: "Salin", value: reply });
    return { text: reply, actions, source: cfg.provider };
  }

  const local = runBuiltInAssistant(message, store, composerContext);
  return { ...local, source: "builtin" };
}
