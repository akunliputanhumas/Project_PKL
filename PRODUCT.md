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

- **Panel Admin (`admin/`)**: Dashboard & Kalender Mingguan, **Jadwal Liputan** (grid 3 kolom + centang aktivasi Daftar Hadir Dewan terintegrasi dengan pilihan lingkup peserta: Semua Anggota Aktif, Hanya Pimpinan DPRD, per Komisi, atau per Fraksi + kirim WA otomatis), **Kehadiran Dewan** (50 anggota DPRD Brebes periode 2024–2029, pencarian instan & filter cepat per Komisi/Fraksi, tombol 1-tap "Hadir" besar untuk ruang sidang, pencatatan lengkap Hadir/Izin/Sakit/Belum Hadir, master Dewan/Komisi/Fraksi/Dapil, dan unduh PDF lengkap per agenda), **Tim Peliput**, **Laporan PDF** (Berita Acara Daftar Hadir per agenda & Rekap Jadwal Liputan tanpa kop surat bawaan dengan blok tanda tangan pejabat siap cetak), Pengaturan & Unduh/Pulihkan Cadangan Data, Cron Trigger anti-sleep Supabase tiap 3 hari di Worker, serta **Asisten Humas** (Chatbot Gemini Free Tier backend-only dengan guardrail ketat).
- **Portal Publik (`publik/`)**: **Daftar Hadir Anggota DPRD** (halaman utama: pemilih agenda rapat bottom-sheet, tampilan sorotan foto anggota yang hadir saja dengan fallback avatar resmi, filter Komisi/Fraksi/Dapil, dan unduh PDF Hadir per agenda), **Agenda Kegiatan** (daftar agenda + simpan `.ics` + tautan langsung lihat & unduh PDF daftar hadir per agenda), dan **Layar Ruang Sidang (`#signage`)** tahan putus-nyambung Wi-Fi dengan indikator koneksi tenang serta tipografi TV 16:9 terbaca dari jarak 5–10 meter.

## Brand Commitments

- **Instansi**: DPRD Kabupaten Brebes — Divisi Humas
- **Palet Resmi**: Navy institusional (`#0F2942`), emas aksen (`#C49A45` / `#E5BE67`), merah aksen (`#B91C1C`), dengan dukungan Light Mode dan Dark Mode penuh.
- **Bahasa Antarmuka**: Bahasa Indonesia formal-operasional, bersih, tanpa teks bantuan internal maupun eksposur teknis.
