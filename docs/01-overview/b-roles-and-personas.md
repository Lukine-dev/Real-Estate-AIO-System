# Roles & Personas

Access control across Real Estate AIO is defined by four persisted roles in `public.profiles.role` (`USER_ROLES` in `packages/shared/src/enums.ts`) plus unauthenticated public access.

---

## 👤 Role Matrix

| Role / Persona | Workspace UI | Primary Responsibilities | Elevated Permissions & Guardrails |
| :--- | :--- | :--- | :--- |
| **Public Visitor** (Unauthenticated) | `/`, `/properties`, `/properties/:slug`, `/login` | Browse `published` listings, submit viewing inquiries, initiate `public_inquiry` AI chat | Read-only access to `published` properties & vacant/public units; inquiries & chat are strictly rate-limited |
| **`owner`** | `/dashboard/*` | Organization governance, team membership management, full portfolio & financial oversight | Exclusive ability to delete team accounts (`DELETE /api/profiles/team/:userId`) alongside full admin rights |
| **`manager`** | `/dashboard/*` | Daily operations: properties, units, leases, invoices, CRM clients, inquiries, maintenance triage, team invites | Shares `ADMIN_ROLES` privileges with `owner` for creates, edits, voids, and domain deletes |
| **`agent`** | `/dashboard/*` | Client outreach, inquiry follow-up, property image uploads, maintenance updates, live chat takeover | Staff read access (`STAFF_ROLES`); cannot delete properties/units/clients/leases/invoices or alter org settings/team roles |
| **`tenant`** | `/portal/*` | View own active/draft leases, inspect and pay own invoices, submit maintenance tickets, update own profile | Scoped strictly to records matching `tenant_user_id = auth.uid()` or matching client `user_id`; cannot access `/dashboard` |

---

## 🛡️ Route & API Guard Summary

- **Frontend Guards (`apps/web/src/components/ProtectedRoute.tsx` & `App.tsx`):**
  - `/dashboard/*` requires an authenticated session with role in `['owner', 'manager', 'agent']`.
  - `/portal/*` permits all authenticated roles (`['tenant', 'agent', 'manager', 'owner']`) so staff can preview portal workflows if needed.
- **Backend Middleware (`apps/api/src/middleware/auth.ts` & `rbac.ts`):**
  - `authenticate` validates the Supabase Bearer JWT via `supabaseAdmin.auth.getUser(token)`, verifies `profiles.is_active === true`, and binds `req.auth` (`userId`, `email`, `organizationId`, `role`, `accessToken`).
  - `requireRoles(...allowedRoles)` rejects unauthorized callers with HTTP `403 FORBIDDEN`.
- **Database Enforcement (`supabase/migrations/001_initial_schema.sql`):**
  - Even if an API endpoint uses a user-scoped Supabase client (`createSupabaseUserClient(auth.accessToken)`), PostgreSQL RLS helpers `public.current_user_org_id()` and `public.current_user_role()` independently verify row-level access.

---

[⬅️ Platform Features](./a-platform-features.md) | [Next ➡️ 02 — Architecture & Monorepo](../02-architecture/index.md)
