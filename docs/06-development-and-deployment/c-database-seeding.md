# Database Setup & Sample Data

<p class="aio-lead">
Before logging in or browsing listings, a fresh Supabase project needs its database migrations applied in order and sample portfolio data loaded using our encryption-ready seeder.
</p>

<div class="aio-summary-box">
  <strong>Storage &amp; Image Safe:</strong> Running <code>npm run seed --workspace=@real-estate/api</code> only upserts database rows—it <strong>never wipes Supabase Storage</strong> and automatically preserves existing property cover and gallery image URLs on conflict.
</div>

---

## Step 1: Build the Database Tables & Storage Folders

Open your Supabase dashboard's **SQL Editor** and run all migration files in `supabase/migrations/`:

1. `001_initial_schema.sql` — Tables, security helpers, profile locks, and baseline access policies.
2. `002_automation_and_docs.sql` — Automation sequences, message logs, deal templates, tasks, Document Studio, vendors, scheduling, expenses, KPI snapshots, and notifications.
3. `002_storage_buckets.sql` — Branding logos, user avatars, private lease PDFs, and repair attachment buckets.
4. `003_chat_and_ai.sql` — Chat conversations, messages, and live Realtime updates.
5. `004_property_images_bucket.sql` — Public property gallery image bucket.
6. `005_rls_delete_policies.sql` — Admin delete protections for clients, inquiries, and tickets.

---

## Step 2: Load Encrypted Sample Data

Running the seeder populates a ready-to-explore demo portfolio (**Vanguard Realty Group**) covering every view in the app:

- **Testing Owner Account (Local &amp; Staging Testing Only):**
  - **Email:** `admin@gmail.com`
  - **Password:** `password`
  - **Role:** `owner` (full RBAC permissions across Dashboard, Document Studio, Automations, Reports, and Team settings)
- **6 Showcase Properties &amp; 4 Apartment Units (`101`, `102`, `201`, `202`):** Preserves existing DB image columns and resolves uploaded files from `property-images/<org>/<property>/`.
- **3 CRM Clients (`Elena Reyes`, `Marco Santos`, `Camille Navarro`):** Encrypted `phone` &amp; `notes` plus `tags`, budgets, preferred locations, and lead scores.
- **Leases, Invoices &amp; Payments:** `1 active` lease, `1 pending_signature` lease, `1 paid` / `1 overdue` / `2 open` invoices, and a settled payment row.
- **Automations, Checklists &amp; Document Studio:** Active multi-step follow-up sequence, enrollment, message logs, deal stage templates, 3 tasks, and 4 documents (including a signed Lease Agreement and Team Playbook).
- **Vendors, Maintenance, Calendar, Financials &amp; Bell Alerts:** 2 encrypted vendors, 2 repair tickets (`1 open`, `1 resolved` with `actual_cost`), agent availability hours, 2 appointments, expenses, 2 KPI snapshots, and unread bell notifications.

> **Security Notice:** The `admin@gmail.com` / `password` credentials are strictly for **local and staging testing**. Rotate or remove them before serving live customer portfolios.

---

<details markdown="1">
<summary><strong>For Developers: Seeder Command &amp; Optional Table-Only Reset SQL</strong></summary>

### Run the Seeder

Ensure `apps/api/.env` uses the same `FIELD_ENCRYPTION_KEY` configured on Render, then run:

```bash
npm run seed --workspace=@real-estate/api
```

### Optional Table-Only Reset (Leaves Supabase Storage Untouched)

Run this in Supabase SQL Editor only if you want to clear sample database rows before re-running `seed` (files in Storage buckets stay untouched):

```sql
TRUNCATE TABLE
  public.notifications,
  public.kpi_snapshots,
  public.expenses,
  public.appointments,
  public.agent_availability,
  public.documents,
  public.tasks,
  public.deal_stage_templates,
  public.message_logs,
  public.sequence_enrollments,
  public.automation_sequences,
  public.chat_messages,
  public.conversations,
  public.payments,
  public.invoices,
  public.maintenance_tickets,
  public.vendors,
  public.leases,
  public.viewing_inquiries,
  public.clients,
  public.units,
  public.properties,
  public.profiles,
  public.organizations
CASCADE;
```

Then run:

```bash
npm run seed --workspace=@real-estate/api
```

</details>

---

[← Environment Keys Reference](./b-environment-variables.md) · [Next: Going Live (Vercel, Render & Supabase) →](d-deployment-render-vercel.md)
