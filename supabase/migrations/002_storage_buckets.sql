-- ============================================================================
-- 002_storage_buckets.sql
-- Supabase Storage buckets and path-based RLS policies
--
-- Path conventions:
--   org-logos               (public):  <organization_id>/<filename>
--   avatars                 (public):  <user_id>/<filename>
--   lease-docs              (private): <organization_id>/<lease_id>/<filename>
--   maintenance-attachments (private): <organization_id>/<ticket_id>/<filename>
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('org-logos', 'org-logos', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('lease-docs', 'lease-docs', false, 20971520, ARRAY['application/pdf', 'image/png', 'image/jpeg']),
  ('maintenance-attachments', 'maintenance-attachments', false, 15728640, ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 1. org-logos (public-read; org owner/manager write under <org_id>/*)
-- ----------------------------------------------------------------------------
CREATE POLICY "org_logos_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'org-logos');

CREATE POLICY "org_logos_admin_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'org-logos'
    AND (storage.foldername(name))[1] = public.current_user_org_id()::text
    AND public.current_user_role() IN ('owner', 'manager')
  );

CREATE POLICY "org_logos_admin_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'org-logos'
    AND (storage.foldername(name))[1] = public.current_user_org_id()::text
    AND public.current_user_role() IN ('owner', 'manager')
  );

CREATE POLICY "org_logos_admin_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'org-logos'
    AND (storage.foldername(name))[1] = public.current_user_org_id()::text
    AND public.current_user_role() IN ('owner', 'manager')
  );

-- ----------------------------------------------------------------------------
-- 2. avatars (public-read; user write under <auth.uid()>/*)
-- ----------------------------------------------------------------------------
CREATE POLICY "avatars_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_self_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars_self_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars_self_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- ----------------------------------------------------------------------------
-- 3. lease-docs (private; <org_id>/<lease_id>/<filename>)
-- ----------------------------------------------------------------------------
CREATE POLICY "lease_docs_select_staff_or_lease_tenant"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'lease-docs'
    AND (
      (
        (storage.foldername(name))[1] = public.current_user_org_id()::text
        AND public.current_user_role() IN ('owner', 'manager', 'agent')
      )
      OR EXISTS (
        SELECT 1 FROM public.leases l
        WHERE l.id::text = (storage.foldername(name))[2]
          AND l.organization_id::text = (storage.foldername(name))[1]
          AND l.tenant_user_id = auth.uid()
      )
    )
  );

CREATE POLICY "lease_docs_staff_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'lease-docs'
    AND (storage.foldername(name))[1] = public.current_user_org_id()::text
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

CREATE POLICY "lease_docs_staff_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'lease-docs'
    AND (storage.foldername(name))[1] = public.current_user_org_id()::text
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

CREATE POLICY "lease_docs_staff_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'lease-docs'
    AND (storage.foldername(name))[1] = public.current_user_org_id()::text
    AND public.current_user_role() IN ('owner', 'manager')
  );

-- ----------------------------------------------------------------------------
-- 4. maintenance-attachments (private; <org_id>/<ticket_id>/<filename>)
-- ----------------------------------------------------------------------------
CREATE POLICY "maintenance_attachments_select_staff_or_reporter"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'maintenance-attachments'
    AND (
      (
        (storage.foldername(name))[1] = public.current_user_org_id()::text
        AND public.current_user_role() IN ('owner', 'manager', 'agent')
      )
      OR EXISTS (
        SELECT 1 FROM public.maintenance_tickets mt
        WHERE mt.id::text = (storage.foldername(name))[2]
          AND mt.organization_id::text = (storage.foldername(name))[1]
          AND mt.reported_by = auth.uid()
      )
    )
  );

CREATE POLICY "maintenance_attachments_insert_org_member"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'maintenance-attachments'
    AND (storage.foldername(name))[1] = public.current_user_org_id()::text
    AND (
      public.current_user_role() IN ('owner', 'manager', 'agent')
      OR EXISTS (
        SELECT 1 FROM public.maintenance_tickets mt
        WHERE mt.id::text = (storage.foldername(name))[2]
          AND mt.organization_id = public.current_user_org_id()
          AND mt.reported_by = auth.uid()
      )
    )
  );

CREATE POLICY "maintenance_attachments_admin_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'maintenance-attachments'
    AND (storage.foldername(name))[1] = public.current_user_org_id()::text
    AND public.current_user_role() IN ('owner', 'manager')
  );
