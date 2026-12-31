-- ============================================================================
-- 002_automation_and_docs.sql
-- In-App Automation Sequences, Deal Tasks, Document Signing Studio,
-- Vendors, Agent Availability & Scheduling, Expenses/Payments, KPI Snapshots,
-- and In-App Notifications.
-- Safe, idempotent migration compatible with 001_initial_schema.sql .. 005.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extend CRM Clients & Leases & Maintenance Tickets
-- ----------------------------------------------------------------------------
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS budget_min NUMERIC(14, 2),
  ADD COLUMN IF NOT EXISTS budget_max NUMERIC(14, 2),
  ADD COLUMN IF NOT EXISTS preferred_location TEXT,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'website',
  ADD COLUMN IF NOT EXISTS assigned_agent_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS lead_score INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_clients_org_agent ON public.clients (organization_id, assigned_agent_id);

-- Expand leases.status CHECK constraint to support 'pending_signature'
DO $$
DECLARE
  constraint_name TEXT;
BEGIN
  SELECT c.conname INTO constraint_name
  FROM pg_constraint c
  JOIN pg_class t ON c.conrelid = t.oid
  JOIN pg_namespace n ON t.relnamespace = n.oid
  WHERE n.nspname = 'public'
    AND t.relname = 'leases'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%status%IN%';

  IF constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.leases DROP CONSTRAINT %I', constraint_name);
  END IF;
END;
$$;

ALTER TABLE public.leases
  ADD CONSTRAINT leases_status_check
  CHECK (status IN ('draft', 'pending_signature', 'active', 'expired', 'terminated'));

-- ----------------------------------------------------------------------------
-- 2. Automation Sequences, Enrollments & Message Logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.automation_sequences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  trigger_event TEXT NOT NULL DEFAULT 'inquiry_created'
    CHECK (trigger_event IN ('inquiry_created', 'client_created', 'lease_expiring', 'manual')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sequences_org_trigger
  ON public.automation_sequences (organization_id, trigger_event, is_active);

DROP TRIGGER IF EXISTS trg_automation_sequences_updated_at ON public.automation_sequences;
CREATE TRIGGER trg_automation_sequences_updated_at
  BEFORE UPDATE ON public.automation_sequences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.sequence_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  sequence_id UUID NOT NULL REFERENCES public.automation_sequences(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL,
  current_step INT NOT NULL DEFAULT 0 CHECK (current_step >= 0),
  next_run_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'paused', 'completed', 'replied')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_enrollments_due
  ON public.sequence_enrollments (status, next_run_at) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_enrollments_org_client
  ON public.sequence_enrollments (organization_id, client_id);

DROP TRIGGER IF EXISTS trg_sequence_enrollments_updated_at ON public.sequence_enrollments;
CREATE TRIGGER trg_sequence_enrollments_updated_at
  BEFORE UPDATE ON public.sequence_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.message_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'sms', 'in_app')),
  direction TEXT NOT NULL DEFAULT 'outbound' CHECK (direction IN ('outbound', 'inbound')),
  subject TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_message_logs_org_client
  ON public.message_logs (organization_id, client_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Deal Stage Templates & Transaction Tasks
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.deal_stage_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  trigger_stage TEXT NOT NULL
    CHECK (trigger_stage IN ('draft', 'pending_signature', 'active', 'expired', 'terminated')),
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, trigger_stage)
);

DROP TRIGGER IF EXISTS trg_deal_stage_templates_updated_at ON public.deal_stage_templates;
CREATE TRIGGER trg_deal_stage_templates_updated_at
  BEFORE UPDATE ON public.deal_stage_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  linked_type TEXT NOT NULL CHECK (linked_type IN ('lease', 'property', 'client', 'maintenance')),
  linked_id UUID NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tasks_org_status_due
  ON public.tasks (organization_id, status, due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_linked
  ON public.tasks (organization_id, linked_type, linked_id);

DROP TRIGGER IF EXISTS trg_tasks_updated_at ON public.tasks;
CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. In-App Document Studio & Signing Vault
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'custom'
    CHECK (category IN ('lease', 'offer', 'disclosure', 'welcome_packet', 'checklist', 'internal_doc', 'custom')),
  linked_type TEXT CHECK (linked_type IS NULL OR linked_type IN ('lease', 'property', 'client', 'unit', 'organization')),
  linked_id UUID,
  content_markdown TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'signed', 'archived')),
  storage_path TEXT,
  signed_by TEXT,
  signed_at TIMESTAMPTZ,
  signature_data_url TEXT,
  version INT NOT NULL DEFAULT 1,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_documents_org_cat_status
  ON public.documents (organization_id, category, status);
CREATE INDEX IF NOT EXISTS idx_documents_linked
  ON public.documents (organization_id, linked_type, linked_id);

DROP TRIGGER IF EXISTS trg_documents_updated_at ON public.documents;
CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Vendors, Maintenance Extensions & Scheduling
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  specialty TEXT NOT NULL DEFAULT 'general',
  email TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vendors_org ON public.vendors (organization_id);

DROP TRIGGER IF EXISTS trg_vendors_updated_at ON public.vendors;
CREATE TRIGGER trg_vendors_updated_at
  BEFORE UPDATE ON public.vendors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.maintenance_tickets
  ADD COLUMN IF NOT EXISTS assigned_vendor_id UUID REFERENCES public.vendors(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS scheduled_date DATE,
  ADD COLUMN IF NOT EXISTS estimated_cost NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS actual_cost NUMERIC(12, 2);

CREATE TABLE IF NOT EXISTS public.agent_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_time > start_time),
  UNIQUE (agent_id, day_of_week)
);

CREATE INDEX IF NOT EXISTS idx_availability_org_agent
  ON public.agent_availability (organization_id, agent_id, day_of_week);

DROP TRIGGER IF EXISTS trg_agent_availability_updated_at ON public.agent_availability;
CREATE TRIGGER trg_agent_availability_updated_at
  BEFORE UPDATE ON public.agent_availability
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  agent_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'confirmed', 'completed', 'cancelled')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_at > start_at)
);

CREATE INDEX IF NOT EXISTS idx_appointments_org_start
  ON public.appointments (organization_id, start_at);
CREATE INDEX IF NOT EXISTS idx_appointments_agent_start
  ON public.appointments (agent_id, start_at);

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON public.appointments;
CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Financial Expenses, Payment Ledger Extensions & KPI Snapshots
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  maintenance_ticket_id UUID REFERENCES public.maintenance_tickets(id) ON DELETE SET NULL,
  category TEXT NOT NULL DEFAULT 'maintenance',
  description TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'PHP' CHECK (char_length(currency) = 3),
  incurred_at DATE NOT NULL DEFAULT CURRENT_DATE,
  receipt_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_org_date
  ON public.expenses (organization_id, incurred_at DESC);

DROP TRIGGER IF EXISTS trg_expenses_updated_at ON public.expenses;
CREATE TRIGGER trg_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Extend existing payments table cleanly for inline manual/ledger logging without breaking PrototypePaymentProvider
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS reference_no TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT;

DO $$
DECLARE
  pm_constraint TEXT;
BEGIN
  SELECT c.conname INTO pm_constraint
  FROM pg_constraint c
  JOIN pg_class t ON c.conrelid = t.oid
  JOIN pg_namespace n ON t.relnamespace = n.oid
  WHERE n.nspname = 'public'
    AND t.relname = 'payments'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%payment_method%';

  IF pm_constraint IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.payments DROP CONSTRAINT %I', pm_constraint);
  END IF;
END;
$$;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_payment_method_check
  CHECK (payment_method IN (
    'prototype_card',
    'prototype_bank_transfer',
    'prototype_wallet',
    'cash',
    'bank_transfer',
    'check',
    'online'
  ));

CREATE TABLE IF NOT EXISTS public.kpi_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kpi_snapshots_org_period
  ON public.kpi_snapshots (organization_id, period_end DESC);

-- ----------------------------------------------------------------------------
-- 7. In-App Notifications
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link_path TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read
  ON public.notifications (organization_id, user_id, is_read, created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. Row-Level Security (RLS) for All New Tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.automation_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sequence_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deal_stage_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kpi_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Staff-managed org tables (idempotent policy drops before creation)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'automation_sequences',
    'sequence_enrollments',
    'message_logs',
    'deal_stage_templates',
    'tasks',
    'documents',
    'vendors',
    'agent_availability',
    'appointments',
    'expenses',
    'kpi_snapshots'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "%s_staff_all" ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%s_staff_all" ON public.%I FOR ALL TO authenticated USING (organization_id = public.current_user_org_id() AND public.current_user_role() IN (''owner'', ''manager'', ''agent'')) WITH CHECK (organization_id = public.current_user_org_id() AND public.current_user_role() IN (''owner'', ''manager'', ''agent''))',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- Allow tenants to read signed/sent documents linked directly to them or their lease
DROP POLICY IF EXISTS "documents_tenant_select" ON public.documents;
CREATE POLICY "documents_tenant_select"
  ON public.documents FOR SELECT
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND status IN ('sent', 'signed')
    AND (
      (linked_type = 'client' AND EXISTS (
        SELECT 1 FROM public.clients c WHERE c.id = documents.linked_id AND c.user_id = auth.uid()
      ))
      OR (linked_type = 'lease' AND EXISTS (
        SELECT 1 FROM public.leases l WHERE l.id = documents.linked_id AND l.tenant_user_id = auth.uid()
      ))
    )
  );

-- Public read on active agent_availability so booking slots work without exposing staff PII
DROP POLICY IF EXISTS "agent_availability_public_read" ON public.agent_availability;
CREATE POLICY "agent_availability_public_read"
  ON public.agent_availability FOR SELECT
  USING (is_active = true);

-- Notifications: user reads/updates own notifications or org-wide broadcasts (user_id IS NULL)
DROP POLICY IF EXISTS "notifications_user_select" ON public.notifications;
CREATE POLICY "notifications_user_select"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND (user_id = auth.uid() OR (user_id IS NULL AND public.current_user_role() IN ('owner', 'manager', 'agent')))
  );

DROP POLICY IF EXISTS "notifications_user_update" ON public.notifications;
CREATE POLICY "notifications_user_update"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND (user_id = auth.uid() OR (user_id IS NULL AND public.current_user_role() IN ('owner', 'manager', 'agent')))
  )
  WITH CHECK (
    organization_id = public.current_user_org_id()
  );

DROP POLICY IF EXISTS "notifications_staff_insert" ON public.notifications;
CREATE POLICY "notifications_staff_insert"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );
