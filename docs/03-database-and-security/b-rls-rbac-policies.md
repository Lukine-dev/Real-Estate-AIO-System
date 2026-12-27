# RLS & RBAC Policies

Real Estate AIO enforces access control at **both** the Express API layer and inside PostgreSQL using Row Level Security (RLS).

---

## 🔐 Dual-Layer Enforcement Model

1. **API Layer (`apps/api/src/middleware/`):**
   - `authenticate` verifies the Bearer token with `supabaseAdmin.auth.getUser(token)`, loads `profiles` (`id`, `email`, `organization_id`, `role`, `is_active`), and rejects missing, invalid, unprovisioned, or deactivated users (`401` / `403`).
   - `requireRoles(...allowedRoles)` gates endpoints using shared role constants (`ADMIN_ROLES = ['owner', 'manager']`, `STAFF_ROLES = ['owner', 'manager', 'agent']`, or `['owner']` for team deletion).
2. **Database Layer (`supabase/migrations/001`, `003`, `005`):**
   - User-scoped operations instantiate `createSupabaseUserClient(auth.accessToken)` so PostgreSQL evaluates RLS policies against `auth.uid()`, `public.current_user_org_id()`, and `public.current_user_role()`.

---

## 📋 Policy Breakdown by Domain

| Domain | Public / Unauthenticated | Tenant (`tenant`) | Staff (`agent`) | Admin (`owner`, `manager`) |
| :--- | :--- | :--- | :--- | :--- |
| **Organizations** | Published org context only where exposed via public listings | Read own org metadata | Read own org metadata | Full read & update (`/dashboard/settings`) |
| **Profiles** | None | Read/update own profile; restricted columns guarded by trigger | Read org team; update own profile | Invite members, toggle roles/status; only `owner` deletes team members |
| **Properties & Units** | Read `published` listings & public units; submit inquiries | Read via public routes or assigned lease context | Read all org listings/units; create/edit properties & units | Full CRUD including delete/archive (blocked if active leases exist) |
| **Clients & Inquiries** | `POST /api/properties/inquiries` (rate-limited) | No direct CRM access | View/manage CRM & inquiries | Full CRUD + `DELETE` (`005_rls_delete_policies.sql`) |
| **Leases, Invoices & Payments** | None | Read own leases/invoices; run checkout & download own receipts | Read/assist org records | Create/update/void/delete leases & invoices |
| **Maintenance Tickets** | None | Create tickets & view own requests | View & triage/assign/update org tickets | Full CRUD + `DELETE` (`005_rls_delete_policies.sql`) |
| **Chat & Realtime** | Start & participate in `public_inquiry` thread via API | Read/insert own `tenant_support` threads (`participant_user_id = auth.uid()`) | Read/reply in all org threads (`sender_type = 'staff'`) & toggle `ai_enabled` | Full staff chat access + AI toggle |

---

> [!IMPORTANT]
> Self-service profile endpoints (`PATCH /api/profiles/me`) and database trigger `guard_profile_restricted_fields()` ensure no user can promote their own `role` or switch `organization_id`.

---

[⬅️ Database Schema](./a-database-schema.md) | [Next ➡️ Storage Buckets & Signed URLs](./c-storage-buckets.md)
