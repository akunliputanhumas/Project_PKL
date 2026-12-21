# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

HTML5, Vanilla JavaScript (ES6+ modular), Tailwind CSS via Tailwind CLI (`package.json` build pipeline compiling to `css/style.css`), crisp SVG iconography (Lucide), and client-side `localStorage` persistence with a repository/adapter-ready store layer (`js/store.js`) designed for future Firebase Firestore or Google Apps Script migration.

## Users

Tim Humas dan Protokol Sekretariat DPRD (koordinator liputan, jurnalis/fotografer lapangan, editor konten media sosial/web, dan staf administrasi pelaporan) yang bekerja di kantor sekretariat maupun perangkat mobile saat meliput agenda kedewanan.

## Product Purpose

Mengelola seluruh siklus kerja Humas DPRD dalam satu ruang operasional: mulai dari penjadwalan liputan agenda dewan, pengiriman surat tugas/info liputan via WhatsApp, pemantauan produksi konten berbasis tahap Kanban, pengarsipan aset media siap publikasi, hingga pencetakan laporan rekapitulasi resmi berkop surat DPRD.

## Positioning

Alat kerja redaksi parlemen yang berjalan instan di sisi klien tanpa server namun terstruktur modular untuk naik kelas ke Firebase/Google Sheets, menyatukan jadwal sidang, distribusi tugas WA lapangan, papan produksi otomatis-ke-arsip, dan cetak laporan berkop surat resmi dalam satu alur kerja tanpa duplikasi input.

## Operating Context

- Digunakan harian pada perangkat desktop/laptop di ruang Humas DPRD (pencahayaan ruang kantor terang) serta diakses responsif di ponsel saat tim lapangan memeriksa lokasi, link Google Drive, atau menggeser status produksi.
- Koordinasi lapangan sehari-hari dilakukan melalui WhatsApp dan penyimpanan file mentah/hasil edit menggunakan folder Google Drive.
- Pelaporan berkala membutuhkan ekspor CSV untuk olah data dan cetak PDF/kertas dengan Kop Surat Resmi Sekretariat DPRD serta blok tanda tangan pejabat.

## Capabilities and Constraints

- **5 Modul Utama:**
  1. **Dashboard:** 4 kartu statistik dinamis (*Liputan Aktif*, *Konten Produksi*, *Menunggu Publikasi*, *Total Arsip*), Kalender Mingguan Interaktif (Senin–Minggu) dengan badge kategori berwarna & modal detail agenda, serta ringkasan alur produksi terbaru.
  2. **Jadwal Liputan:** Pencarian, filter kategori berbasis dropdown list, tambah/edit/hapus jadwal (Judul Kegiatan, Kategori teks bebas dengan saran otomatis, Tanggal & Jam, Lokasi, Tim Peliput/PIC berbasis dropdown list, Link Folder Google Drive, Catatan), CRUD Tim Peliput (tambah/ubah/hapus anggota beserta peran & nomor WA opsional), serta fitur Notifikasi WA Otomatis (salin teks penugasan rapi & tautan langsung `wa.me` dengan auto-prefill nomor WA peliput).
  3. **Produksi Konten (Kanban Board):** 4 kolom (*Terjadwal*, *Liputan*, *Editing*, *Publikasi*), filter kategori dropdown list, Drag & Drop antar kolom + tombol cepat *"Lanjut Tahap"* untuk perangkat sentuh, tampilan PIC & tautan Google Drive. Otomatisasi: memindahkan kartu ke *Publikasi* otomatis mencatat waktu publikasi, memasukkan data ke *Arsip Media*, dan memperbarui kalkulasi *Laporan Otomatis*.
  4. **Arsip Media:** Daftar terstruktur seluruh konten berstatus *Publikasi*, filter kategori dropdown list & bulan + pencarian, tanggal publikasi, dan akses cepat folder Google Drive.
  5. **Laporan Otomatis:** Visualisasi capaian publikasi per kategori, filter kategori dropdown list, tombol *Unduh Excel (.xlsx)* dengan format workbook 2 sheet (Rekap Publikasi & Ringkasan Kategori) lengkap dengan header laporan, header kolom navy, border, wrap text, lebar kolom otomatis, freeze pane, dan auto-filter, serta tombol *Cetak / Simpan PDF* (`window.print()`) bersih tanpa Kop Surat.
- **Struktur File:** `index.html`, `css/style.css`, `js/store.js`, `js/excel.js`, `js/app.js` (ditambah `package.json`, `tailwind.config.js`, `src/input.css` untuk pipeline Tailwind CLI).
- **Batasan Data:** Seluruh persistensi sementara menggunakan `localStorage` dengan lapisan adapter modular agar mudah dihubungkan ke Firebase Firestore atau Google Apps Script. Belum ada autentikasi backend nyata.

## Brand Commitments

- **Nama Aplikasi:** Sistem Jadwal Liputan & Content Planner DPRD
- **Identitas Navigasi & Profil:** "Humas DPRD"
- **Tema Pinned:** Resmi parlemen yang bersih dan modern — putih bersih (`#FFFFFF`), abu-abu terang (`#F8FAFC`), biru dongker/navy (`#0F172A` / `#1E3A8A`) untuk sidebar tetap kiri (collapsible di mobile), dan aksen emas lembut (`#D97706` / `#F59E0B`).
- **Bahasa Antarmuka:** Bahasa Indonesia formal-operasional khas pemerintahan/sekretariat dewan.

## Evidence on Hand

- Belum ada aset logo instansi resmi atau database produksi nyata di repositori.
- Aplikasi menyertakan data contoh realistis (*synthetic/demo data*) khas kegiatan DPRD (*Rapat Paripurna*, *Kunjungan Kerja*, *Podcast Dewan*, *Rapat Dengar Pendapat / Lainnya*) serta tombol muat ulang data contoh agar langsung hidup saat pertama kali dibuka dan mudah diganti dengan data aktual.

## Product Principles

1. **Satu Sumber Data Lintas Tahap:** Perubahan pada jadwal atau perpindahan kartu Kanban langsung tercermin di Dashboard, Arsip Media, dan Laporan Otomatis tanpa input ulang.
2. **Kecepatan Kerja Lapangan & Meja Redaksi:** Tugas harian yang berulang (kirim info WA, buka Drive, naikkan tahap produksi) selalu dapat diselesaikan dalam satu klik, baik di desktop maupun layar sentuh.
3. **Kewibawaan Resmi Tanpa Beban Visual:** Antarmuka memancarkan tata tertib lembaga parlemen melalui tipografi bersih, angka tabular rapi, dan hierarki jelas tanpa dekorasi berlebih.
4. **Siap Cetak dan Siap Naik Kelas:** Keluaran laporan memenuhi format administratif surat dinas Indonesia, sementara lapisan data tetap terpisah rapi dari UI untuk migrasi backend di tahap berikutnya.

## Accessibility & Inclusion

- Kontras warna teks memenuhi WCAG AA (≥4.5:1 untuk teks isi dan teks sekunder di atas permukaan terang maupun sidebar navy gelap).
- Seluruh kontrol interaktif (navigasi, modal, tombol cepat Kanban, filter, formulir) dapat diakses penuh lewat keyboard dengan indikator `:focus-visible` yang jelas dan ramah layar sentuh pada viewport mobile.
