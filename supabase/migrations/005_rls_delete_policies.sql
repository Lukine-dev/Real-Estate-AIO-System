-- ============================================================================
-- 005_rls_delete_policies.sql
-- Adds admin delete RLS policies for CRM clients, viewing inquiries, and tickets
-- ============================================================================

CREATE POLICY "clients_admin_delete"
  ON public.clients FOR DELETE
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

CREATE POLICY "viewing_inquiries_admin_delete"
  ON public.viewing_inquiries FOR DELETE
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

CREATE POLICY "maintenance_admin_delete"
  ON public.maintenance_tickets FOR DELETE
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );
