-- ============================================================================
-- 004_property_images_bucket.sql
-- Public-read storage bucket for property cover & gallery imagery
-- Path convention: <organization_id>/<property_id>/<filename>
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('property-images', 'property-images', true, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "property_images_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'property-images');

CREATE POLICY "property_images_staff_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'property-images'
    AND (storage.foldername(name))[1] = public.current_user_org_id()::text
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

CREATE POLICY "property_images_staff_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'property-images'
    AND (storage.foldername(name))[1] = public.current_user_org_id()::text
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

CREATE POLICY "property_images_staff_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'property-images'
    AND (storage.foldername(name))[1] = public.current_user_org_id()::text
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );
