# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Monorepo dua aplikasi produksi (`admin/` dan `publik/`) berbasis React 19, Vite 6, Tailwind CSS 3, Lucide Icons, Firebase Auth & Cloud Firestore (real-time sync), Supabase Storage (konversi otomatis foto anggota & logo ke WebP), serta Cloudflare Workers (`worker.js` + `functions/api/*`) untuk API aman (`/api/chat` Gemini Free Tier, `/api/fonnte`, `/api/storage`).

## Users

1. **Panel Admin (`admin/`)**: Tim Divisi Humas & Sekretariat DPRD Kabupaten Brebes (koordinator liputan, peliput lapangan, dan operator ruang sidang) pada desktop maupun ponsel.
2. **Portal Publik (`publik/`)**: Masyarakat Kabupaten Brebes, peserta rapat, serta tampilan **Layar Ruang Sidang (TV Signage)** di gedung DPRD.

## Product Purpose

Mengelola dan menampilkan dua layanan inti Sekretariat DPRD Kabupaten Brebes secara real-time tanpa duplikasi dengan situs berita pusat:
1. **Jadwal Liputan & Agenda Kegiatan** (penjadwalan kegiatan, penugasan tim peliput, notifikasi & pengingat WhatsApp otomatis, serta ekspor rekap PDF).
2. **Daftar Hadir Anggota DPRD** (pencatatan kehadiran 50 anggota per agenda rapat — terintegrasi langsung dari Jadwal Liputan maupun agenda rapat mandiri, tampilan sorotan publik & Layar Ruang Sidang, serta **unduh PDF daftar hadir per agenda**).

## Capabilities and Constraints

- **Panel Admin (`admin/`)**: Dashboard & Kalender Mingguan, **Jadwal Liputan** (grid 3 kolom + centang aktivasi Daftar Hadir Dewan terintegrasi + kirim WA otomatis), **Kehadiran Dewan** (50 anggota DPRD Brebes periode 2024–2029, pencatatan lengkap Hadir/Izin/Sakit/Belum Hadir, master Dewan/Komisi/Fraksi/Dapil, dan unduh PDF lengkap per agenda), **Tim Peliput**, **Laporan PDF** (daftar hadir per agenda & rekap jadwal liputan), Pengaturan & Cadangan JSON, serta **Asisten Humas** (Chatbot Gemini Free Tier backend-only dengan guardrail ketat).
- **Portal Publik (`publik/`)**: **Daftar Hadir Anggota DPRD** (halaman utama: pemilih agenda rapat bottom-sheet, tampilan sorotan foto anggota yang hadir saja, filter Komisi/Fraksi/Dapil, dan unduh PDF Hadir per agenda), **Agenda Kegiatan** (daftar agenda + simpan `.ics` + tautan langsung lihat & unduh PDF daftar hadir per agenda), dan **Layar Ruang Sidang (`#signage`)**.

## Brand Commitments

- **Instansi**: DPRD Kabupaten Brebes — Divisi Humas
- **Palet Resmi**: Navy institusional (`#0F2942`), emas aksen (`#C49A45` / `#E5BE67`), merah aksen (`#B91C1C`), dengan dukungan Light Mode dan Dark Mode penuh.
- **Bahasa Antarmuka**: Bahasa Indonesia formal-operasional, bersih, tanpa teks bantuan internal maupun eksposur teknis.
