# Permissions & Tenant Isolation

<p class="aio-lead">
Real Estate AIO checks who you are and what you are allowed to touch at two separate gates—first in the backend API server, and a second time inside the database itself.
</p>

<div class="aio-summary-box">
  <strong>Why double-checking matters:</strong> Even if a request reaches the database unexpectedly, PostgreSQL's built-in Row Level Security (RLS) padlocks still refuse any read or edit outside that user's organization and role.
</div>

---

## Who Can Access Each Area

| Area | Public Visitor | Tenant | Agent | Manager | Owner |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Published Property Listings** | Read only | Read only | Full create & edit | Full CRUD + delete/archive | Full CRUD + delete/archive |
| **Viewing Inquiries** | Submit new request | No CRM access | View & update pipeline, convert to client | Full access + delete | Full access + delete |
| **CRM Clients & Notes** | None | None | View, add, edit, quick-assign | Full access + delete | Full access + delete |
| **Leases, Invoices & Payments** | None | View own leases/invoices, pay & download receipts | View organization records | Create, edit, void, delete | Create, edit, void, delete |
| **Maintenance Tickets** | None | Submit new tickets & view own | View, triage, assign, resolve | Full access + delete | Full access + delete |
| **Company Settings & Team** | None | Own personal profile only | View team, edit own profile | Edit org settings, invite/update team | All Manager rights + remove team accounts |
| **Live Chat & AI Toggle** | Start public inquiry thread | View & reply in own support thread | Reply in all org chats & toggle AI on/off | Full staff chat + AI toggle | Full staff chat + AI toggle |

---

<details markdown="1">
<summary><strong>For Developers: How API Middleware & PostgreSQL RLS Work Together</strong></summary>

1. **API Layer (`apps/api/src/middleware/`):**
   - `authenticate` validates the Bearer JWT via `supabaseAdmin.auth.getUser(token)`, checks `profiles.is_active === true`, and binds `req.auth` (`userId`, `email`, `organizationId`, `role`, `accessToken`).
   - `requireRoles(...allowedRoles)` checks `ADMIN_ROLES` (`['owner', 'manager']`), `STAFF_ROLES` (`['owner', 'manager', 'agent']`), or `['owner']` for team deletion and returns HTTP `403 FORBIDDEN` if unauthorized.
2. **PostgreSQL Layer (`001`, `003`, `005` migrations):**
   - User-scoped operations execute through `createSupabaseUserClient(auth.accessToken)`.
   - Security-definer functions `public.current_user_org_id()` and `public.current_user_role()` isolate every query to `auth.uid()`'s organization and role.
   - `guard_profile_restricted_fields()` runs `BEFORE UPDATE` on `public.profiles` so self-service updates cannot mutate `role`, `organization_id`, or `is_active`.

</details>

---

[← What Information Is Stored](./a-database-schema.md) · [Next: Document & Photo Storage →](c-storage-buckets.md)
