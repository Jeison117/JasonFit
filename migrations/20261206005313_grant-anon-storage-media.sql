-- Restore anon privileges on storage schema and storage.objects for public bucket 'media'
-- Security boundary: RLS remains enabled and policies restrict anon strictly to bucket = 'media'

ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA storage TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO anon;

DROP POLICY IF EXISTS "media_anon_select" ON storage.objects;
DROP POLICY IF EXISTS "media_anon_insert" ON storage.objects;
DROP POLICY IF EXISTS "media_anon_update" ON storage.objects;
DROP POLICY IF EXISTS "media_anon_delete" ON storage.objects;

CREATE POLICY "media_anon_select" ON storage.objects
  FOR SELECT TO anon
  USING (bucket = 'media');

CREATE POLICY "media_anon_insert" ON storage.objects
  FOR INSERT TO anon
  WITH CHECK (bucket = 'media');

CREATE POLICY "media_anon_update" ON storage.objects
  FOR UPDATE TO anon
  USING (bucket = 'media')
  WITH CHECK (bucket = 'media');

CREATE POLICY "media_anon_delete" ON storage.objects
  FOR DELETE TO anon
  USING (bucket = 'media');
