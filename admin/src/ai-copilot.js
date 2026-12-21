const ID_DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const ID_MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

function escHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDateId(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "baru-baru ini";
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return `${ID_DAYS[d.getDay()]}, ${d.getDate()} ${ID_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function splitPoints(raw) {
  return String(raw || "")
    .split(/\r?\n|[;]+/)
    .map((x) => x.replace(/^[-•*\d.)\s]+/, "").trim())
    .filter((x) => x.length >= 4);
}

export function buildStructuredLocalDraft({
  poinUtama = "",
  narasumber = "",
  kutipan = "",
  tindakLanjut = "",
  rubrik = "Paripurna",
  lokasi = "Gedung DPRD Kabupaten Brebes",
  tanggal = "",
  existingJudul = ""
}) {
  const points = splitPoints(poinUtama);
  const firstPoint = points[0] || String(poinUtama || "").trim();
  const cleanRubrik = String(rubrik || "Paripurna").trim();
  const cleanLokasi = String(lokasi || "Gedung DPRD Kabupaten Brebes").trim();
  const cleanDate = formatDateId(tanggal);
  const cleanSpeaker = String(narasumber || "Pimpinan dan Anggota DPRD Kabupaten Brebes").trim();
  const cleanQuote = String(kutipan || "").trim().replace(/^["“]+|["”]+$/g, "");
  const cleanFollowUp = String(tindakLanjut || "").trim();

  const generatedTitle = existingJudul && existingJudul.trim().length >= 8
    ? existingJudul.trim()
    : `DPRD Kabupaten Brebes Bahas ${firstPoint.replace(/\.$/, "").slice(0, 120)}`;

  const subJudul = `${cleanRubrik} DPRD Kabupaten Brebes — ${cleanLokasi}`;
  const ringkasan = `DPRD Kabupaten Brebes melalui ${cleanRubrik} menggelar kegiatan pembahasan terkait ${firstPoint.replace(/\.$/, "")} di ${cleanLokasi}, ${cleanDate}.`.slice(0, 320);

  const paragraphs = [
    `<p><strong>BREBES</strong> — Dewan Perwakilan Rakyat Daerah (DPRD) Kabupaten Brebes melalui ${escHtml(cleanRubrik)} melaksanakan kegiatan resmi di ${escHtml(cleanLokasi)} pada ${escHtml(cleanDate)}. Agenda tersebut dihadiri oleh ${escHtml(cleanSpeaker)} untuk membahas ${escHtml(firstPoint.replace(/\.$/, ""))}.</p>`
  ];

  if (points.length > 1) {
    paragraphs.push(
      `<h2>Pokok Pembahasan</h2>`,
      `<p>Dalam jalannya forum, beberapa catatan strategis turut menjadi perhatian bersama guna memastikan pelaksanaan program daerah berjalan tepat sasaran:</p>`,
      `<ul>${points.map((pt) => `<li>${escHtml(pt.replace(/\.$/, ""))}.</li>`).join("")}</ul>`
    );
  } else {
    paragraphs.push(
      `<p>Pembahasan difokuskan pada penyelarasan langkah kelembagaan serta pengawasan program kerja perangkat daerah agar manfaatnya dapat dirasakan secara langsung oleh masyarakat Kabupaten Brebes.</p>`
    );
  }

  if (cleanQuote) {
    paragraphs.push(
      `<blockquote>“${escHtml(cleanQuote)}” — ${escHtml(cleanSpeaker)}</blockquote>`
    );
  }

  if (cleanFollowUp) {
    paragraphs.push(
      `<h2>Tindak Lanjut</h2>`,
      `<p>${escHtml(cleanFollowUp)}</p>`
    );
  } else {
    paragraphs.push(
      `<p>Sekretariat DPRD Kabupaten Brebes memastikan seluruh hasil pembahasan dan rekomendasi kegiatan ini akan ditindaklanjuti sesuai mekanisme dan tata tertib kedewanan yang berlaku.</p>`
    );
  }

  return {
    source: "template",
    draft: {
      judul: generatedTitle.slice(0, 260),
      subJudul: subJudul.slice(0, 260),
      ringkasan,
      isiBeritaHtml: paragraphs.join("")
    }
  };
}

export async function generateNewsDraftWithCopilot(input, { authToken = "" } = {}) {
  const localResult = buildStructuredLocalDraft(input);
  const isStaticVitePreview = typeof window !== "undefined"
    && /^https?:\/\/(127\.0\.0\.1|localhost):(4173|5173)$/i.test(window.location.origin);
  if (!authToken || isStaticVitePreview) return localResult;

  try {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 16000) : null;
    try {
      const res = await fetch("/api/ai-draft", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(input),
        ...(controller ? { signal: controller.signal } : {})
      });
      if (!res.ok) return localResult;
      const data = await res.json().catch(() => null);
      if (data?.ok && data?.draft?.isiBeritaHtml) {
        return { source: "gemini", draft: data.draft };
      }
      return localResult;
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch {
    return localResult;
  }
}
