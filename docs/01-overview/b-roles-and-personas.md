# Who Uses the Platform (Roles)

<p class="aio-lead">
Every person who signs in gets a tailored view matching their responsibilities—so tenants only see their own home and bills, agents focus on clients, and owners control organization settings.
</p>

<div class="aio-summary-box">
  <strong>Why roles matter:</strong> Role permissions stop accidental mistakes—for example, preventing a resident from viewing another tenant's private messages, or stopping a non-admin from deleting a property record.
</div>

---

## Everyday Role Breakdown

| Role | Where They Work | What They Can Do | What Is Protected From Them |
| :--- | :--- | :--- | :--- |
| **Public Visitor** (No login) | Public website (`/`, `/properties`) | Browse published listings, search by location or type, submit viewing requests, chat with the AI concierge | Draft or archived listings, private client notes, other users' inquiries, leases, and invoices |
| **Tenant** | Tenant Portal (`/portal/*`) | View their own active/draft lease PDF, pay open invoices, download receipts, submit repair requests, edit their own profile | All other tenants' records, CRM leads, team dashboard pages, and organization settings |
| **Agent** | Team Dashboard (`/dashboard/*`) | View portfolio properties, add/edit listings & units, manage CRM clients & inquiries, triage maintenance tickets, step into live chat | Deleting properties/units/clients/invoices, inviting or removing staff, changing company branding |
| **Manager** | Team Dashboard (`/dashboard/*`) | Everything an Agent can do, plus creating/editing/voiding leases & invoices, inviting team members, updating branding, and deleting approved records | Permanently deleting team member accounts (reserved for Owner) |
| **Owner** | Team Dashboard (`/dashboard/*`) | Full operational, billing, and governance authority across their organization, including removing team accounts | Strictly isolated to their own organization—cannot inspect other organizations on the platform |

---

## Built-In Safety Checks

1. **No Self-Promotion:** Even when a user updates their own profile (such as changing their phone number or photo), both the backend API and the database automatically block any attempt to change their own `role`, `organization`, or `active` status.
2. **Double Verification:** First the website hides restricted pages; next the backend server verifies the user's sign-in token and role; finally the PostgreSQL database itself enforces row-by-row access rules before returning data.

---

<details markdown="1">
<summary><strong>For Developers: RBAC Constants, Middleware & Database Enforcement</strong></summary>

- **Role Enum (`packages/shared/src/enums.ts`):** `USER_ROLES = ['owner', 'manager', 'agent', 'tenant']`, `STAFF_ROLES = ['owner', 'manager', 'agent']`, `ADMIN_ROLES = ['owner', 'manager']`.
- **Frontend Route Guard (`apps/web/src/components/ProtectedRoute.tsx`):** Restricts `/dashboard/*` to `['owner', 'manager', 'agent']` and permits authenticated portal access on `/portal/*`.
- **Express Middleware (`apps/api/src/middleware/auth.ts` & `rbac.ts`):** `authenticate` resolves the caller via `supabaseAdmin.auth.getUser(token)` and checks `profiles.is_active === true`; `requireRoles(...)` enforces endpoint permissions and returns `403 FORBIDDEN` otherwise.
- **Database Trigger (`supabase/migrations/001_initial_schema.sql`):** `guard_profile_restricted_fields()` plus RLS helpers `public.current_user_org_id()` and `public.current_user_role()` enforce tenant and role boundaries at the SQL layer.

</details>

---

[← What Real Estate AIO Does](./a-platform-features.md) · [Next: Plain-English Glossary →](c-glossary.md)
