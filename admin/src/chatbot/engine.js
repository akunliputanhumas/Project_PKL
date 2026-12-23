import { getChatbotConfig, DEFAULT_GEMINI_MODEL } from "./config.js";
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

export async function checkServerGeminiStatus(store) {
  try {
    const authToken = await store?.getOperatorAuthToken?.();
    if (!authToken) return { serverConfigured: false, defaultModel: DEFAULT_GEMINI_MODEL };
    const res = await fetch("/api/chat", {
      method: "GET",
      headers: { Authorization: `Bearer ${authToken}` }
    });
    if (!res.ok) return { serverConfigured: false, defaultModel: DEFAULT_GEMINI_MODEL };
    const data = await res.json().catch(() => null);
    return {
      serverConfigured: Boolean(data?.serverConfigured),
      defaultModel: String(data?.defaultModel || DEFAULT_GEMINI_MODEL)
    };
  } catch {
    return { serverConfigured: false, defaultModel: DEFAULT_GEMINI_MODEL };
  }
}

function buildLiveDatabaseSnapshot(store, composerCtx) {
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const dewan = (store?.getDewan?.() || []).filter((d) => d && d.aktif !== false);
  const dewanById = new Map(dewan.map((d) => [d.id, d]));
  const items = store?.getItems?.() || [];
  const peliput = store?.getPeliput?.() || [];
  const rapat = store?.getRapat?.() || [];

  const published = items
    .filter((i) => i.status === "Publikasi")
    .sort((a, b) => String(b.publishedAt || b.tanggal || "").localeCompare(String(a.publishedAt || a.tanggal || "")));
  const scheduled = items
    .filter((i) => i.status !== "Publikasi")
    .sort((a, b) => `${a.tanggal || ""} ${a.waktu || ""}`.localeCompare(`${b.tanggal || ""} ${b.waktu || ""}`));

  const pimpinan = dewan
    .filter((d) => /ketua dprd|wakil ketua dprd/i.test(d.jabatan || ""))
    .map((d) => `- ${d.nama} | ${d.jabatan} | ${d.fraksi || "-"} | ${d.dapil || "-"}`);

  const byKomisi = new Map();
  for (const d of dewan) {
    const key = String(d.komisi || "Pimpinan / Lainnya").trim() || "Pimpinan / Lainnya";
    if (!byKomisi.has(key)) byKomisi.set(key, []);
    byKomisi.get(key).push(`${d.nama} (${d.jabatan || "Anggota"}, ${d.fraksi || "-"}${d.dapil ? `, ${d.dapil}` : ""})`);
  }
  const komisiLines = [];
  for (const [komisi, members] of byKomisi.entries()) {
    komisiLines.push(`[${komisi} (${members.length})]: ${members.join("; ")}`);
  }

  const scheduledLines = scheduled.slice(0, 25).map((it) => {
    const st = it.peliputStatus ? ` | Status lapangan: ${it.peliputStatus}` : "";
    const dc = it.dresscode ? ` | Dresscode: ${it.dresscode}` : "";
    return `- ${it.tanggal || "-"} ${it.waktu || "-"} WIB | [${it.kategori || "-"}] ${it.judul} | Lokasi: ${it.lokasi || "-"} | PIC: ${it.pic || "-"}${dc}${st}`;
  });

  const publishedLines = published.slice(0, 15).map((it) => {
    const sum = String(it.ringkasan || "").replace(/\s+/g, " ").trim().slice(0, 140);
    return `- ${it.tanggal || "-"} | [${it.kategori || "-"}] ${it.judul} | Penulis: ${it.penulis || it.pic || "-"} | Editor: ${it.editor || "-"}${sum ? ` | Ringkas: ${sum}` : ""}`;
  });

  const peliputLines = peliput.slice(0, 30).map(
    (p) => `- ${p.nama} (${p.peran || "Peliput"}, WA: ${p.noWa ? "terisi" : "belum diisi"})`
  );

  const rapatLines = rapat.slice(0, 8).map((r, idx) => {
    const s = store?.getAttendanceSummary?.(r.id) || { total: 0, hadir: 0, izin: 0, sakit: 0, belumHadir: 0, quorumPct: 0 };
    let detailAbsent = "";
    if (idx === 0 && s.total > 0) {
      const rows = store?.getAbsensiByJadwal?.(r.id) || [];
      const nonHadir = rows
        .filter((row) => row.status && row.status !== "Hadir")
        .slice(0, 20)
        .map((row) => {
          const nama = dewanById.get(row.dewanId)?.nama || row.nama || row.dewanId;
          return `${nama} (${row.status}${row.catatan ? `: ${row.catatan}` : ""})`;
        });
      if (nonHadir.length > 0) {
        detailAbsent = ` | Tidak/Belum Hadir: ${nonHadir.join("; ")}`;
      }
    }
    return `- ${r.tanggal || "-"} ${r.waktu || "-"} WIB | [${r.jenisRapat || "Rapat"}] ${r.judul} | Lokasi: ${r.lokasi || "-"} | Kehadiran: Hadir ${s.hadir}/${s.total} (${s.quorumPct}%), Izin ${s.izin}, Sakit ${s.sakit}, Belum Hadir ${s.belumHadir}${detailAbsent}`;
  });

  let draftBlock = "Status Editor Berita: Admin saat ini tidak sedang membuka editor berita.";
  if (composerCtx?.isOpen) {
    const d = composerCtx.getDraft();
    const plain = htmlToPlainText(d.isiBeritaHtml || "");
    draftBlock = [
      "=== DRAF EDITOR BERITA YANG SEDANG DIBUKA ADMIN ===",
      `- Judul: ${d.judul || "(kosong)"}`,
      `- Subjudul: ${d.subJudul || "(kosong)"}`,
      `- Rubrik/Kategori: ${d.kategori || "-"}`,
      `- Tanggal & Jam: ${d.tanggal || "-"} ${d.waktu || ""}`,
      `- Lokasi: ${d.lokasi || "-"}`,
      `- Penulis: ${d.penulis || "-"} | Editor: ${d.editor || "-"}`,
      `- Foto Utama: ${d.thumbnailUrl ? "Sudah terpasang" : "BELUM terpasang (wajib sebelum publikasi)"}`,
      `- Ringkasan: ${d.ringkasan || "(kosong)"}`,
      `- Jumlah kata isi: ${countWords(d.isiBeritaHtml || "")} kata`,
      plain ? `- Isi naskah lengkap:\n${plain.slice(0, 4500)}` : "- Isi naskah masih kosong."
    ].join("\n");
  }

  return [
    "Anda adalah Chatbot Redaksi AI resmi Bagian Humas Sekretariat DPRD Kabupaten Brebes.",
    "Aturan utama:",
    "1. Jawab dalam Bahasa Indonesia yang jelas, natural, profesional, dan langsung siap dipakai kerja redaksi.",
    "2. Seluruh data di bawah adalah DATA LIVE REAL-TIME langsung dari database Firestore sistem admin saat pesan ini dikirim.",
    "3. WAJIB gunakan data live di bawah untuk fakta nama anggota DPRD, jabatan, komisi, fraksi, dapil, jadwal liputan, berita, tim peliput, rapat, dan kehadiran. JANGAN pernah mengarang nama, angka, atau jadwal yang tidak ada di data live.",
    "4. Jika data yang ditanyakan memang kosong atau belum tercatat di database live, sampaikan dengan jujur.",
    "5. Bila diminta menulis/menyunting berita, gunakan gaya jurnalistik resmi DPRD (piramida terbalik, dateline BREBES — ...) yang selaras dengan fakta database dan draf editor.",
    "",
    `Waktu sistem sekarang: ${fmtDate(todayIso)} (${todayIso})`,
    `Statistik Live Database: ${dewan.length} Anggota DPRD aktif | ${scheduled.length} Jadwal Liputan Terjadwal | ${published.length} Berita Terpublikasi | ${rapat.length} Agenda Rapat | ${peliput.length} Tim Peliput`,
    "",
    "=== PIMPINAN DPRD KABUPATEN BREBES ===",
    pimpinan.length ? pimpinan.join("\n") : "(belum ada data pimpinan)",
    "",
    "=== DAFTAR LENGKAP ANGGOTA DPRD KABUPATEN BREBES (PER KOMISI) ===",
    komisiLines.length ? komisiLines.join("\n") : "(belum ada data anggota)",
    "",
    "=== JADWAL LIPUTAN AKTIF (TERJADWAL) ===",
    scheduledLines.length ? scheduledLines.join("\n") : "(belum ada jadwal liputan terjadwal)",
    "",
    "=== BERITA TERPUBLIKASI TERBARU ===",
    publishedLines.length ? publishedLines.join("\n") : "(belum ada berita terpublikasi)",
    "",
    "=== TIM PELIPUT HUMAS ===",
    peliputLines.length ? peliputLines.join("\n") : "(daftar tim peliput saat ini kosong)",
    "",
    "=== AGENDA RAPAT & REKAP KEHADIRAN LIVE ===",
    rapatLines.length ? rapatLines.join("\n") : "(belum ada agenda rapat)",
    "",
    draftBlock
  ].join("\n");
}

async function callChatProxy({ cfg, message, history, systemPrompt, store }) {
  const authToken = await store?.getOperatorAuthToken?.();
  if (!authToken) {
    throw new Error("Sesi autentikasi admin diperlukan untuk menggunakan Chatbot AI.");
  }
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`
    },
    body: JSON.stringify({
      provider: cfg.provider,
      apiKey: cfg.apiKey,
      model: cfg.model,
      endpoint: cfg.endpoint,
      message,
      history: (history || []).slice(-10),
      systemPrompt
    })
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Layanan Chatbot AI gagal (HTTP ${res.status}).`);
  }
  return data;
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

  if (/(siapa|ketua|wakil|komisi|fraksi|anggota|dewan|cari)/.test(q)) {
    const matched = findMatchingDewan(raw, dewanList);
    if (matched.length > 0) {
      const shown = matched.slice(0, 8);
      const lines = shown.map((d) => `• ${d.nama} — ${d.jabatan || "Anggota"} (${d.komisi || "-"}, ${d.fraksi || "-"})`);
      const more = matched.length > shown.length ? `\n...dan ${matched.length - shown.length} anggota lainnya.` : "";
      return { text: `Ditemukan ${matched.length} anggota DPRD Kabupaten Brebes:\n${lines.join("\n")}${more}`, actions };
    }
  }

  return {
    text: "Mode Lokal sedang aktif (terbatas pada perintah tetap). Untuk percakapan AI penuh yang sinkron dengan seluruh database, pilih Google Gemini API pada ikon Pengaturan di pojok kanan atas.",
    actions: []
  };
}

export async function askRedaksiChatbot({ message, history = [], store, composerContext = null, cfgOverride = null }) {
  const cfg = cfgOverride || getChatbotConfig();

  if (cfg.provider !== "builtin") {
    const systemPrompt = buildLiveDatabaseSnapshot(store, composerContext);
    const res = await callChatProxy({ cfg, message, history, systemPrompt, store });
    const reply = res.text;
    const actions = [];
    if (composerContext?.isOpen && reply.length >= 25) {
      const html = reply
        .split(/\n{2,}/)
        .map((p) => `<p>${esc(p.trim()).replace(/\n/g, "<br>")}</p>`)
        .join("");
      actions.push({ type: "insert-html", label: "Sisipkan ke Naskah", value: html });
    }
    actions.push({ type: "copy", label: "Salin", value: reply });
    return { text: reply, actions, source: res.source || cfg.provider, modelUsed: res.modelUsed };
  }

  const local = runBuiltInAssistant(message, store, composerContext);
  return { ...local, source: "builtin" };
}
