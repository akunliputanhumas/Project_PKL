# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Monorepo dua aplikasi produksi (`admin/` dan `publik/`) berbasis React 19, Vite 6, Tailwind CSS 3, Lucide Icons, Firebase Auth & Cloud Firestore (real-time sync), Supabase Storage (konversi otomatis JPG/PNG/WebP/HEIC → WebP), serta Cloudflare Workers (`worker.js` + `functions/api/*`) untuk API aman (`/api/chat` Gemini Free Tier, `/api/fonnte`, `/api/storage`, `/api/view`, dan SSR OG tag `/berita/:slug`).

## Users

1. **Panel Admin (`admin/`)**: Tim Divisi Humas Sekretariat DPRD Kabupaten Brebes (koordinator liputan, peliput lapangan, editor berita, dan operator ruang sidang) pada desktop kantor maupun ponsel saat bertugas di lapangan.
2. **Portal Publik (`publik/`)**: Masyarakat Kabupaten Brebes, jurnalis, serta tampilan **Layar Ruang Sidang (TV Signage)** di gedung DPRD.

## Product Purpose

Mengelola dan memublikasikan siklus kerja Humas DPRD Kabupaten Brebes secara terpadu dan real-time: penjadwalan liputan, notifikasi WhatsApp otomatis ke tim peliput/grup, penyuntingan & publikasi berita lengkap dengan foto WebP wajib, pencatatan daftar hadir 50 anggota DPRD per rapat, ekspor laporan PDF bersih, serta portal berita publik & layar kehadiran ruang sidang.

## Positioning

Platform redaksi dan transparansi publik resmi Divisi Humas Sekretariat DPRD Kabupaten Brebes yang ringan, cepat, aman (autentikasi operator Firebase, guardrail Chatbot khusus redaksi, validasi ketat & header keamanan penuh), serta adaptif penuh dari layar TV ruang sidang hingga ponsel 360px.

## Capabilities and Constraints

- **Panel Admin (`admin/`)**:
  - **Dashboard & Kalender Operasional**, **Jadwal Liputan** (grid 3 kolom + kirim WA otomatis via Fonnte), **Produksi Konten** (2 tahap: Terjadwal & Publikasi + Rich News Editor 21 font & konversi foto WebP wajib), **Berita & Publikasi**, **Analitik & Laporan PDF**, **Kehadiran Dewan** (50 anggota DPRD Brebes periode 2024–2029, urut per jabatan), **Tim Peliput**, **Pengaturan & Cadangan JSON**, serta **Chatbot Redaksi** (Gemini Free Tier backend-only dengan guardrail ketat khusus data & naskah DPRD).
- **Portal Publik (`publik/`)**:
  - **Berita Resmi** (indeks editorial, filter rubrik/bulan, pencarian fuzzy + suggest, halaman detail berita lengkap + progress baca + share WhatsApp & OG preview), **Daftar Hadir Anggota DPRD** (tampilan Hadir-only Spotlight interaktif, filter Komisi/Fraksi/Dapil, unduh PDF per rapat), **Agenda** (visibilitas diatur dari Admin + ekspor `.ics`), serta **Layar Ruang Sidang (`#signage`)**.

## Brand Commitments

- **Instansi**: DPRD Kabupaten Brebes — Divisi Humas
- **Palet Resmi**: Navy institusional (`#0F2942`), emas aksen (`#C49A45` / `#E5BE67`), merah rubrik (`#B91C1C`), dengan dukungan penuh Light Mode dan Dark Mode yang konsisten.
- **Bahasa Antarmuka**: Bahasa Indonesia formal, bersih, tanpa teks bantuan internal atau eksposur konfigurasi teknis pada UI.

## Accessibility & Inclusion

- Root tipografi `16px` dengan lantai keterbacaan teks fungsional `>= 11–12px`, kontras teks & placeholder memenuhi WCAG AA (`>= 4.5:1`), kontrol mobile adaptif berbasis bottom-sheet (`dvh` + `visualViewport`) tanpa overflow horizontal dan tanpa auto-zoom iOS.
