-- =============================================================================
-- Supabase Storage Setup — Bucket & Policy Foto Anggota Dewan
-- Jalankan langsung di Supabase Dashboard > SQL Editor
-- Struktur path bersih: dewan/<komisi>/<fraksi>/<nama>.jpg
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'foto-dewan',
  'foto-dewan',
  true,
  6291456,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read foto-dewan" ON storage.objects;
DROP POLICY IF EXISTS "Allow upload foto-dewan" ON storage.objects;
DROP POLICY IF EXISTS "Allow update foto-dewan" ON storage.objects;
DROP POLICY IF EXISTS "Allow delete foto-dewan" ON storage.objects;

CREATE POLICY "Public read foto-dewan"
ON storage.objects FOR SELECT
USING (bucket_id = 'foto-dewan');

CREATE POLICY "Allow upload foto-dewan"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'foto-dewan'
  AND (storage.foldername(name))[1] = 'dewan'
);

CREATE POLICY "Allow update foto-dewan"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'foto-dewan'
  AND (storage.foldername(name))[1] = 'dewan'
);

CREATE POLICY "Allow delete foto-dewan"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'foto-dewan'
  AND (storage.foldername(name))[1] = 'dewan'
);
