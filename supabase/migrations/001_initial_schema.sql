-- ============================================================================
-- 001_initial_schema.sql
-- Multi-tenant Real Estate Portfolio & Management Platform
-- Core tables, indexes, triggers, and Row-Level Security (RLS) policies
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Generic updated_at trigger function
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. Organizations (Tenants / Agencies / Property Management Companies)
-- ----------------------------------------------------------------------------
CREATE TABLE public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  logo_url TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  address TEXT,
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (char_length(currency) = 3),
  settings JSONB NOT NULL DEFAULT '{
    "billing": {
      "tax_rate_percent": 0,
      "payment_terms_days": 14,
      "late_fee_percent": 0,
      "invoice_prefix": "INV"
    },
    "public_site": {
      "tagline": "",
      "hero_title": "",
      "show_agent_contact": true,
      "allow_public_inquiries": true
    }
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_organizations_slug ON public.organizations (slug);

CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Profiles (1:1 with auth.users, scoped to an organization + RBAC role)
-- ----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'tenant' CHECK (role IN ('owner', 'manager', 'agent', 'tenant')),
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  notification_preferences JSONB NOT NULL DEFAULT '{
    "email_invoices": true,
    "email_maintenance": true,
    "email_chat": true,
    "in_app_alerts": true
  }'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_organization_id ON public.profiles (organization_id);
CREATE INDEX idx_profiles_org_role ON public.profiles (organization_id, role);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent authenticated non-service-role users from escalating restricted fields
CREATE OR REPLACE FUNCTION public.guard_profile_restricted_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
  actor_role TEXT;
BEGIN
  IF auth.uid() IS NULL OR jwt_role = 'service_role' THEN
    RETURN NEW;
  END IF;

  SELECT role INTO actor_role FROM public.profiles WHERE id = auth.uid();

  -- Self-update or non-admin update cannot mutate restricted system fields
  IF NEW.id = auth.uid() OR actor_role NOT IN ('owner', 'manager') THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
       OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Cannot modify restricted profile fields (role, organization_id, is_active)';
    END IF;
  END IF;

  -- Even managers cannot change organization_id or promote anyone to owner
  IF actor_role = 'manager' THEN
    IF NEW.organization_id IS DISTINCT FROM OLD.organization_id THEN
      RAISE EXCEPTION 'Cannot move user across organizations';
    END IF;
    IF NEW.role = 'owner' AND OLD.role <> 'owner' THEN
      RAISE EXCEPTION 'Only an owner can assign the owner role';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_guard_restricted
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_restricted_fields();

-- Helper functions for RLS (SECURITY DEFINER avoids recursive RLS evaluation on profiles)
CREATE OR REPLACE FUNCTION public.current_user_org_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- ----------------------------------------------------------------------------
-- 3. Properties & Units
-- ----------------------------------------------------------------------------
CREATE TABLE public.properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  property_type TEXT NOT NULL CHECK (property_type IN ('residential', 'commercial', 'industrial', 'land', 'mixed_use')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'leased', 'sold', 'archived')),
  address_line1 TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT,
  postal_code TEXT,
  country TEXT NOT NULL DEFAULT 'US',
  price NUMERIC(14, 2) NOT NULL CHECK (price >= 0),
  listing_type TEXT NOT NULL DEFAULT 'rent' CHECK (listing_type IN ('rent', 'sale')),
  bedrooms INT CHECK (bedrooms IS NULL OR bedrooms >= 0),
  bathrooms NUMERIC(4, 1) CHECK (bathrooms IS NULL OR bathrooms >= 0),
  area_sqft NUMERIC(10, 2) CHECK (area_sqft IS NULL OR area_sqft >= 0),
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  cover_image_url TEXT,
  gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_properties_org_status ON public.properties (organization_id, status);
CREATE INDEX idx_properties_published_city ON public.properties (status, city) WHERE status = 'published';
CREATE INDEX idx_properties_slug ON public.properties (slug);

CREATE TRIGGER trg_properties_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  unit_number TEXT NOT NULL,
  floor INT,
  bedrooms INT CHECK (bedrooms IS NULL OR bedrooms >= 0),
  bathrooms NUMERIC(4, 1) CHECK (bathrooms IS NULL OR bathrooms >= 0),
  area_sqft NUMERIC(10, 2) CHECK (area_sqft IS NULL OR area_sqft >= 0),
  monthly_rent NUMERIC(12, 2) NOT NULL CHECK (monthly_rent >= 0),
  status TEXT NOT NULL DEFAULT 'vacant' CHECK (status IN ('vacant', 'occupied', 'maintenance', 'reserved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (property_id, unit_number)
);

CREATE INDEX idx_units_org_property ON public.units (organization_id, property_id);

CREATE TRIGGER trg_units_updated_at
  BEFORE UPDATE ON public.units
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. CRM Clients & Viewing Inquiries
-- ----------------------------------------------------------------------------
CREATE TABLE public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_agent_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  client_type TEXT NOT NULL DEFAULT 'lead' CHECK (client_type IN ('lead', 'prospect', 'tenant', 'buyer')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_clients_org_type ON public.clients (organization_id, client_type);
CREATE INDEX idx_clients_user_id ON public.clients (user_id);

CREATE TRIGGER trg_clients_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.viewing_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  preferred_date TIMESTAMPTZ,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'scheduled', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_viewing_inquiries_org_status ON public.viewing_inquiries (organization_id, status);
CREATE INDEX idx_viewing_inquiries_property ON public.viewing_inquiries (property_id);

-- ----------------------------------------------------------------------------
-- 5. Leases
-- ----------------------------------------------------------------------------
CREATE TABLE public.leases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE RESTRICT,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  tenant_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  monthly_rent NUMERIC(12, 2) NOT NULL CHECK (monthly_rent >= 0),
  security_deposit NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (security_deposit >= 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'expired', 'terminated')),
  document_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE INDEX idx_leases_org_status ON public.leases (organization_id, status);
CREATE INDEX idx_leases_tenant_user_id ON public.leases (tenant_user_id);

CREATE TRIGGER trg_leases_updated_at
  BEFORE UPDATE ON public.leases
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Invoices & Payments
-- ----------------------------------------------------------------------------
CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  lease_id UUID REFERENCES public.leases(id) ON DELETE SET NULL,
  tenant_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (char_length(currency) = 3),
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('draft', 'open', 'paid', 'overdue', 'void')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, invoice_number)
);

CREATE INDEX idx_invoices_org_status ON public.invoices (organization_id, status);
CREATE INDEX idx_invoices_tenant_user_id ON public.invoices (tenant_user_id);

CREATE TRIGGER trg_invoices_updated_at
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  tenant_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'prototype',
  provider_reference TEXT NOT NULL UNIQUE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (char_length(currency) = 3),
  payment_method TEXT NOT NULL DEFAULT 'prototype_card' CHECK (payment_method IN ('prototype_card', 'prototype_bank_transfer', 'prototype_wallet')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  receipt_number TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_payments_org_status ON public.payments (organization_id, status);
CREATE INDEX idx_payments_invoice_id ON public.payments (invoice_id);
CREATE INDEX idx_payments_tenant_user_id ON public.payments (tenant_user_id);

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. Maintenance Tickets
-- ----------------------------------------------------------------------------
CREATE TABLE public.maintenance_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  reported_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  attachment_paths JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_maintenance_org_status ON public.maintenance_tickets (organization_id, status);
CREATE INDEX idx_maintenance_reported_by ON public.maintenance_tickets (reported_by);

CREATE TRIGGER trg_maintenance_tickets_updated_at
  BEFORE UPDATE ON public.maintenance_tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Row-Level Security (RLS)
-- ============================================================================
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.viewing_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_tickets ENABLE ROW LEVEL SECURITY;

-- Organizations: public read for storefronts/listings; admin-only updates
CREATE POLICY "organizations_public_select"
  ON public.organizations FOR SELECT
  USING (true);

CREATE POLICY "organizations_admin_update"
  ON public.organizations FOR UPDATE
  TO authenticated
  USING (
    id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager')
  )
  WITH CHECK (
    id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

-- Profiles: self read + staff org read; self update without changing restricted fields
CREATE POLICY "profiles_select_self_or_org_staff"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR (
      organization_id = public.current_user_org_id()
      AND public.current_user_role() IN ('owner', 'manager', 'agent')
    )
  );

CREATE POLICY "profiles_self_update"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND organization_id = public.current_user_org_id()
    AND role = public.current_user_role()
  );

CREATE POLICY "profiles_admin_update"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager')
  )
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

-- Properties: public read for published listings; org members read own org; staff write
CREATE POLICY "properties_select_published_or_org"
  ON public.properties FOR SELECT
  USING (
    status = 'published'
    OR organization_id = public.current_user_org_id()
  );

CREATE POLICY "properties_staff_insert"
  ON public.properties FOR INSERT
  TO authenticated
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

CREATE POLICY "properties_staff_update"
  ON public.properties FOR UPDATE
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  )
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

CREATE POLICY "properties_admin_delete"
  ON public.properties FOR DELETE
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

-- Units: public read if parent property is published, or org member
CREATE POLICY "units_select_public_or_org"
  ON public.units FOR SELECT
  USING (
    organization_id = public.current_user_org_id()
    OR EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = units.property_id AND p.status = 'published'
    )
  );

CREATE POLICY "units_staff_all"
  ON public.units FOR ALL
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  )
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

-- Clients: org staff only
CREATE POLICY "clients_staff_select"
  ON public.clients FOR SELECT
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

CREATE POLICY "clients_staff_insert"
  ON public.clients FOR INSERT
  TO authenticated
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

CREATE POLICY "clients_staff_update"
  ON public.clients FOR UPDATE
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  )
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

-- Viewing Inquiries: anyone can submit for a published property; staff can view/update
CREATE POLICY "viewing_inquiries_public_insert"
  ON public.viewing_inquiries FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = viewing_inquiries.property_id
        AND p.organization_id = viewing_inquiries.organization_id
        AND p.status = 'published'
    )
  );

CREATE POLICY "viewing_inquiries_staff_select"
  ON public.viewing_inquiries FOR SELECT
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

CREATE POLICY "viewing_inquiries_staff_update"
  ON public.viewing_inquiries FOR UPDATE
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  )
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

-- Leases: tenant reads own lease; staff manages org leases
CREATE POLICY "leases_select_tenant_or_staff"
  ON public.leases FOR SELECT
  TO authenticated
  USING (
    tenant_user_id = auth.uid()
    OR (
      organization_id = public.current_user_org_id()
      AND public.current_user_role() IN ('owner', 'manager', 'agent')
    )
  );

CREATE POLICY "leases_staff_write"
  ON public.leases FOR ALL
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  )
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );

-- Invoices: tenant reads own invoices; staff manages org invoices
CREATE POLICY "invoices_select_tenant_or_staff"
  ON public.invoices FOR SELECT
  TO authenticated
  USING (
    tenant_user_id = auth.uid()
    OR (
      organization_id = public.current_user_org_id()
      AND public.current_user_role() IN ('owner', 'manager', 'agent')
    )
  );

CREATE POLICY "invoices_admin_write"
  ON public.invoices FOR ALL
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager')
  )
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

-- Payments: tenant reads own payments; staff reads org payments
CREATE POLICY "payments_select_tenant_or_staff"
  ON public.payments FOR SELECT
  TO authenticated
  USING (
    tenant_user_id = auth.uid()
    OR (
      organization_id = public.current_user_org_id()
      AND public.current_user_role() IN ('owner', 'manager', 'agent')
    )
  );

CREATE POLICY "payments_insert_tenant_or_staff"
  ON public.payments FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      tenant_user_id = auth.uid()
      AND organization_id = public.current_user_org_id()
    )
    OR (
      organization_id = public.current_user_org_id()
      AND public.current_user_role() IN ('owner', 'manager')
    )
  );

-- Maintenance Tickets: reporter reads own tickets; staff manages org tickets
CREATE POLICY "maintenance_select_reporter_or_staff"
  ON public.maintenance_tickets FOR SELECT
  TO authenticated
  USING (
    reported_by = auth.uid()
    OR (
      organization_id = public.current_user_org_id()
      AND public.current_user_role() IN ('owner', 'manager', 'agent')
    )
  );

CREATE POLICY "maintenance_insert_tenant_or_staff"
  ON public.maintenance_tickets FOR INSERT
  TO authenticated
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND (
      public.current_user_role() IN ('owner', 'manager', 'agent')
      OR reported_by = auth.uid()
    )
  );

CREATE POLICY "maintenance_staff_update"
  ON public.maintenance_tickets FOR UPDATE
  TO authenticated
  USING (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  )
  WITH CHECK (
    organization_id = public.current_user_org_id()
    AND public.current_user_role() IN ('owner', 'manager', 'agent')
  );
