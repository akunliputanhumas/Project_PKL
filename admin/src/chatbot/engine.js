import { clearLegacyChatbotStorage } from "./config.js";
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
    "Anda adalah Chatbot Redaksi resmi Divisi Humas Sekretariat DPRD Kabupaten Brebes.",
    "Aturan utama:",
    "1. Jawab dalam Bahasa Indonesia yang jelas, natural, profesional, dan langsung siap dipakai kerja redaksi.",
    "2. Seluruh data di bawah adalah DATA LIVE REAL-TIME langsung dari sistem operasional saat pesan ini dikirim.",
    "3. WAJIB gunakan data live di bawah untuk fakta nama anggota DPRD, jabatan, komisi, fraksi, dapil, jadwal liputan, berita, tim peliput, rapat, dan kehadiran. JANGAN pernah mengarang nama, angka, atau jadwal yang tidak ada di data live.",
    "4. Jika data yang ditanyakan memang kosong atau belum tercatat, sampaikan dengan jujur.",
    "5. Bila diminta menulis/menyunting berita, gunakan gaya jurnalistik resmi DPRD (piramida terbalik, dateline BREBES — ...) yang selaras dengan fakta database dan draf editor.",
    "",
    `Waktu sistem sekarang: ${fmtDate(todayIso)} (${todayIso})`,
    `Statistik Live: ${dewan.length} Anggota DPRD aktif | ${scheduled.length} Jadwal Liputan Terjadwal | ${published.length} Berita Terpublikasi | ${rapat.length} Agenda Rapat | ${peliput.length} Tim Peliput`,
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

async function callChatProxy({ message, history, systemPrompt, store }) {
  const authToken = await store?.getOperatorAuthToken?.();
  if (!authToken) {
    throw new Error("Sesi autentikasi diperlukan. Silakan login ulang.");
  }
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`
    },
    body: JSON.stringify({
      message,
      history: (history || []).slice(-10),
      systemPrompt
    })
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || "Layanan asisten sedang mengalami gangguan sementara.");
  }
  return data;
}

export async function askRedaksiChatbot({ message, history = [], store, composerContext = null }) {
  clearLegacyChatbotStorage();
  const systemPrompt = buildLiveDatabaseSnapshot(store, composerContext);
  const res = await callChatProxy({ message, history, systemPrompt, store });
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
  return { text: reply, actions };
}
