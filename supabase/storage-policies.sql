-- =============================================================================
-- Supabase Storage Security Policy — Bucket Foto Anggota DPRD (Read-Only Publik)
-- Jalankan di Supabase Dashboard > SQL Editor
--
-- Keamanan:
--   - Publik HANYA boleh membaca foto (SELECT) pada bucket `foto-dewan`.
--   - Seluruh operasi unggah (INSERT), ubah (UPDATE), dan hapus (DELETE)
--     dilakukan melalui proxy backend Cloudflare Worker `/api/storage` yang
--     memverifikasi token login operator Firebase Auth lalu menggunakan
--     `SUPABASE_SERVICE_ROLE_KEY` (bypass RLS secara aman di sisi server).
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'foto-dewan',
  'foto-dewan',
  true,
  5242880,
  ARRAY['image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Hapus seluruh policy tulis/hapus publik yang tidak aman
DROP POLICY IF EXISTS "Public read foto-dewan" ON storage.objects;
DROP POLICY IF EXISTS "Allow upload foto-dewan" ON storage.objects;
DROP POLICY IF EXISTS "Allow update foto-dewan" ON storage.objects;
DROP POLICY IF EXISTS "Allow delete foto-dewan" ON storage.objects;

-- Izinkan hanya baca publik untuk menampilkan foto di Portal Publik & Layar Sidang
CREATE POLICY "Public read foto-dewan"
ON storage.objects FOR SELECT
USING (bucket_id = 'foto-dewan');
