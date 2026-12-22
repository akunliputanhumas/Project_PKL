export const EDITOR_FONT_GROUPS = [
  {
    group: "Editorial & Berita (Serif)",
    fonts: [
      { label: "Newsreader", value: "Newsreader", key: "newsreader", stack: "'Newsreader', Georgia, serif" },
      { label: "Merriweather", value: "Merriweather", key: "merriweather", stack: "'Merriweather', Georgia, serif" },
      { label: "Lora", value: "Lora", key: "lora", stack: "'Lora', Georgia, serif" },
      { label: "Source Serif 4", value: "Source Serif 4", key: "source serif 4", stack: "'Source Serif 4', Georgia, serif" },
      { label: "Playfair Display", value: "Playfair Display", key: "playfair display", stack: "'Playfair Display', Georgia, serif" },
      { label: "PT Serif", value: "PT Serif", key: "pt serif", stack: "'PT Serif', Georgia, serif" },
      { label: "Georgia", value: "Georgia", key: "georgia", stack: "Georgia, serif" },
      { label: "Times New Roman", value: "Times New Roman", key: "times new roman", stack: "'Times New Roman', Times, serif" }
    ]
  },
  {
    group: "Modern & Redaksi (Sans)",
    fonts: [
      { label: "IBM Plex Sans (Default)", value: "IBM Plex Sans", key: "ibm plex sans", stack: "'IBM Plex Sans', system-ui, sans-serif" },
      { label: "Plus Jakarta Sans", value: "Plus Jakarta Sans", key: "plus jakarta sans", stack: "'Plus Jakarta Sans', system-ui, sans-serif" },
      { label: "Inter", value: "Inter", key: "inter", stack: "'Inter', system-ui, sans-serif" },
      { label: "Roboto", value: "Roboto", key: "roboto", stack: "'Roboto', Arial, sans-serif" },
      { label: "Open Sans", value: "Open Sans", key: "open sans", stack: "'Open Sans', Arial, sans-serif" },
      { label: "Poppins", value: "Poppins", key: "poppins", stack: "'Poppins', system-ui, sans-serif" },
      { label: "Montserrat", value: "Montserrat", key: "montserrat", stack: "'Montserrat', system-ui, sans-serif" }
    ]
  },
  {
    group: "Dokumen Standar",
    fonts: [
      { label: "Arial", value: "Arial", key: "arial", stack: "Arial, Helvetica, sans-serif" },
      { label: "Calibri", value: "Calibri", key: "calibri", stack: "Calibri, 'Segoe UI', sans-serif" },
      { label: "Verdana", value: "Verdana", key: "verdana", stack: "Verdana, Geneva, sans-serif" },
      { label: "Tahoma", value: "Tahoma", key: "tahoma", stack: "Tahoma, Geneva, sans-serif" }
    ]
  },
  {
    group: "Monospace & Data",
    fonts: [
      { label: "IBM Plex Mono", value: "IBM Plex Mono", key: "ibm plex mono", stack: "'IBM Plex Mono', monospace" },
      { label: "Courier New", value: "Courier New", key: "courier new", stack: "'Courier New', Courier, monospace" }
    ]
  }
];

export const EDITOR_FONT_OPTIONS = EDITOR_FONT_GROUPS.flatMap((g) => g.fonts);

export const FONT_FAMILY_MAP = {
  ...Object.fromEntries(EDITOR_FONT_OPTIONS.map((f) => [f.key, f.stack])),
  "times": "'Times New Roman', Times, serif",
  "helvetica": "Arial, Helvetica, sans-serif",
  "segoe ui": "Calibri, 'Segoe UI', sans-serif",
  "trebuchet ms": "'Trebuchet MS', sans-serif",
  "courier": "'Courier New', Courier, monospace"
};

export const EDITOR_SIZE_OPTIONS = [
  { label: "10", value: "10px", px: 10 },
  { label: "11", value: "11px", px: 11 },
  { label: "12", value: "12px", px: 12 },
  { label: "13", value: "13px", px: 13 },
  { label: "14", value: "14px", px: 14 },
  { label: "15", value: "15px", px: 15 },
  { label: "16", value: "16px", px: 16 },
  { label: "18", value: "18px", px: 18 },
  { label: "20", value: "20px", px: 20 },
  { label: "22", value: "22px", px: 22 },
  { label: "24", value: "24px", px: 24 },
  { label: "28", value: "28px", px: 28 },
  { label: "32", value: "32px", px: 32 },
  { label: "36", value: "36px", px: 36 },
  { label: "42", value: "42px", px: 42 }
];

export const LINE_HEIGHT_OPTIONS = [
  { label: "1.15×", value: "1.15" },
  { label: "1.3×", value: "1.3" },
  { label: "1.5×", value: "1.5" },
  { label: "1.65×", value: "1.65" },
  { label: "1.75×", value: "1.75" },
  { label: "2.0×", value: "2.0" },
  { label: "2.2×", value: "2.2" }
];

export const LETTER_SPACING_OPTIONS = [
  { label: "Normal", value: "0em" },
  { label: "Rapat (-0.02)", value: "-0.02em" },
  { label: "Sedang (+0.02)", value: "0.02em" },
  { label: "Renggang (+0.05)", value: "0.05em" },
  { label: "Lebar (+0.10)", value: "0.1em" }
];

export const TEXT_COLOR_SWATCHES = [
  { label: "Hitam", value: "#09090B" },
  { label: "Arang", value: "#27272A" },
  { label: "Abu Gelap", value: "#52525B" },
  { label: "Abu Sedang", value: "#71717A" },
  { label: "Abu Terang", value: "#A1A1AA" },
  { label: "Perak", value: "#D4D4D8" },
  { label: "Putih Tulang", value: "#F4F4F5" },
  { label: "Putih", value: "#FFFFFF" },

  { label: "Navy Gelap", value: "#0B1F3A" },
  { label: "Navy Instansi", value: "#0F2942" },
  { label: "Biru Royal", value: "#1D4ED8" },
  { label: "Biru Cerah", value: "#2563EB" },
  { label: "Biru Langit", value: "#0284C7" },
  { label: "Cyan Tua", value: "#0E7490" },
  { label: "Teal", value: "#0F766E" },
  { label: "Toska", value: "#0D9488" },

  { label: "Marun", value: "#7F1D1D" },
  { label: "Merah Redaksi", value: "#991B1B" },
  { label: "Merah", value: "#DC2626" },
  { label: "Merah Terang", value: "#EF4444" },
  { label: "Oranye Tua", value: "#C2410C" },
  { label: "Oranye", value: "#EA580C" },
  { label: "Amber Tua", value: "#B45309" },
  { label: "Emas", value: "#CA8A04" },

  { label: "Hijau Hutan", value: "#14532D" },
  { label: "Hijau Tua", value: "#15803D" },
  { label: "Hijau Zamrud", value: "#059669" },
  { label: "Hijau Daun", value: "#16A34A" },
  { label: "Zaitun", value: "#4D7C0F" },
  { label: "Cokelat Gelap", value: "#451A03" },
  { label: "Cokelat", value: "#78350F" },
  { label: "Tembaga", value: "#9A3412" },

  { label: "Indigo Tua", value: "#312E81" },
  { label: "Indigo", value: "#4338CA" },
  { label: "Ungu Tua", value: "#581C87" },
  { label: "Ungu", value: "#7C3AED" },
  { label: "Fuchsia", value: "#A21CAF" },
  { label: "Magenta", value: "#BE185D" },
  { label: "Rose", value: "#E11D48" },
  { label: "Slate Biru", value: "#334155" }
];

export const HIGHLIGHT_SWATCHES = [
  { label: "Kuning Lembut", value: "#FEF9C3" },
  { label: "Kuning Stabilo", value: "#FEF08A" },
  { label: "Amber Muda", value: "#FDE68A" },
  { label: "Oranye Muda", value: "#FFEDD5" },
  { label: "Merah Muda", value: "#FEE2E2" },
  { label: "Rose Muda", value: "#FFE4E6" },
  { label: "Pink Muda", value: "#FCE7F3" },
  { label: "Ungu Muda", value: "#F3E8FF" },
  { label: "Indigo Muda", value: "#E0E7FF" },
  { label: "Biru Muda", value: "#DBEAFE" },
  { label: "Langit Muda", value: "#E0F2FE" },
  { label: "Cyan Muda", value: "#CFFAFE" },
  { label: "Toska Muda", value: "#CCFBF1" },
  { label: "Hijau Muda", value: "#DCFCE7" },
  { label: "Lime Muda", value: "#ECFCCB" },
  { label: "Abu Muda", value: "#E4E4E7" }
];

export const SPECIAL_SYMBOLS = [
  { label: "BREBES — ", insert: "BREBES — ", title: "Dateline Brebes" },
  { label: "—", insert: "—", title: "Em dash" },
  { label: "–", insert: "–", title: "En dash" },
  { label: "“…”", insert: "“...”", title: "Tanda kutip" },
  { label: "Rp ", insert: "Rp ", title: "Rupiah" },
  { label: "%", insert: "%", title: "Persen" },
  { label: "°", insert: "°", title: "Derajat" },
  { label: "±", insert: "±", title: "Kurang lebih" },
  { label: "×", insert: "×", title: "Kali" },
  { label: "÷", insert: "÷", title: "Bagi" },
  { label: "²", insert: "²", title: "Kuadrat" },
  { label: "³", insert: "³", title: "Kubik" },
  { label: "§", insert: "§", title: "Pasal" },
  { label: "•", insert: "• ", title: "Poin" },
  { label: "→", insert: "→", title: "Panah kanan" },
  { label: "✓", insert: "✓ ", title: "Centang" },
  { label: "©", insert: "©", title: "Hak cipta" },
  { label: "™", insert: "™", title: "Merek" }
];

export const NEWS_TEMPLATES = [
  {
    id: "paripurna",
    label: "Rapat Paripurna",
    html: `<p>BREBES — Dewan Perwakilan Rakyat Daerah (DPRD) Kabupaten Brebes menggelar Rapat Paripurna dengan agenda [tulis agenda utama] di Ruang Sidang Utama Gedung DPRD Kabupaten Brebes.</p><p>Rapat yang dipimpin oleh [nama pimpinan sidang] tersebut dihadiri anggota dewan lintas fraksi, perwakilan Pemerintah Kabupaten Brebes, serta unsur Forkopimda.</p><h2>Pokok Pembahasan dan Keputusan</h2><p>[Uraikan keputusan utama, pandangan fraksi, atau kesepakatan strategis dalam sidang.]</p><blockquote>“Masukkan kutipan langsung pimpinan sidang atau juru bicara fraksi di sini.”</blockquote><p>Hasil keputusan Rapat Paripurna ini selanjutnya ditindaklanjuti sesuai ketentuan peraturan perundang-undangan.</p>`
  },
  {
    id: "komisi",
    label: "Rapat Komisi / Banggar",
    html: `<p>BREBES — [Komisi I/II/III/IV / Badan Anggaran] DPRD Kabupaten Brebes melaksanakan rapat kerja bersama [nama OPD mitra kerja] di Ruang Rapat Gedung DPRD Kabupaten Brebes.</p><p>Pertemuan membahas evaluasi capaian program, serapan anggaran, serta pemetaan kendala teknis pelayanan masyarakat di lapangan.</p><h2>Catatan dan Rekomendasi</h2><ul><li>[Poin rekomendasi pertama]</li><li>[Poin rekomendasi kedua]</li><li>[Target tindak lanjut bersama perangkat daerah]</li></ul><blockquote>“Masukkan kutipan langsung pimpinan atau anggota komisi di sini.”</blockquote><p>Komisi menjadwalkan pemantauan berkala untuk memastikan seluruh rekomendasi dijalankan tepat waktu.</p>`
  },
  {
    id: "kunker",
    label: "Kunjungan Kerja / Sidak",
    html: `<p>BREBES — Jajaran [Komisi / Pimpinan] DPRD Kabupaten Brebes melaksanakan kunjungan kerja lapangan ke [nama lokasi/fasilitas] untuk meninjau kondisi aktual di lapangan.</p><p>Rombongan berdialog langsung dengan pengelola, petugas teknis, dan warga setempat guna menghimpun data faktual terkait mutu layanan dan kebutuhan mendesak.</p><h2>Temuan Lapangan</h2><p>[Uraikan temuan lapangan dan masukan masyarakat.]</p><aside data-callout="fact"><p><strong>Ringkasan Kunjungan:</strong></p><ul><li>Lokasi: [Isi lokasi]</li><li>Fokus: [Isi fokus peninjauan]</li><li>Tindak Lanjut: [Isi rencana tindak lanjut]</li></ul></aside><p>Seluruh catatan lapangan akan dibawa ke rapat kerja bersama perangkat daerah terkait.</p>`
  },
  {
    id: "reses",
    label: "Reses & Serap Aspirasi",
    html: `<p>BREBES — Anggota DPRD Kabupaten Brebes menggelar kegiatan reses di [nama desa/kecamatan, Daerah Pemilihan ...] untuk menjaring aspirasi masyarakat secara langsung.</p><p>Dialog terbuka bersama perangkat desa, tokoh masyarakat, kelompok tani, dan warga menghimpun usulan prioritas di bidang infrastruktur, pendidikan, kesehatan, dan ekonomi daerah.</p><h2>Usulan Prioritas Warga</h2><ul><li>[Usulan infrastruktur/irigasi/jalan]</li><li>[Usulan layanan publik/ekonomi lokal]</li></ul><blockquote>“Masukkan kutipan langsung anggota dewan saat dialog reses.”</blockquote><p>Usulan yang terhimpun dimasukkan dalam Pokok-Pokok Pikiran (Pokir) DPRD untuk dikawal pada perencanaan pembangunan daerah.</p>`
  },
  {
    id: "audiensi",
    label: "Audiensi / RDP",
    html: `<p>BREBES — DPRD Kabupaten Brebes menerima audiensi dari [nama organisasi/perwakilan warga] di Gedung DPRD Kabupaten Brebes untuk mendengarkan penyampaian aspirasi secara langsung.</p><p>Pertemuan diterima [pimpinan/komisi penerima] bersama perangkat daerah terkait guna merumuskan solusi bersama yang terukur.</p><h2>Hasil Pertemuan</h2><p>[Rangkum masukan warga serta tanggapan resmi dari DPRD dan OPD terkait.]</p><blockquote>“Masukkan kutipan resmi tanggapan DPRD.”</blockquote><p>DPRD Kabupaten Brebes akan mengawal pelaksanaan hasil audiensi sesuai kewenangan yang berlaku.</p>`
  }
];
