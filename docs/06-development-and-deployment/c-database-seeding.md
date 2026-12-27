# Database Setup & Sample Data

<p class="aio-lead">
Before logging in or browsing listings, a fresh Supabase project needs two things: its database tables built in order, and sample portfolio data loaded using our encryption-ready seeder.
</p>

<div class="aio-summary-box">
  <strong>Why use the TypeScript seeder instead of plain SQL?</strong> Because the dashboard encrypts client phones, notes, and inquiry messages automatically, running <code>npm run seed --workspace=@real-estate/api</code> guarantees every demo row is properly encrypted and matches your live property images in Supabase Storage.
</div>

---

## Step 1: Build the Database Tables & Storage Folders

Open your Supabase dashboard's **SQL Editor** and run all five migration files in `supabase/migrations/` from `001` through `005`:

1. `001_initial_schema.sql` — Tables, security helpers, profile locks, and baseline access policies.
2. `002_storage_buckets.sql` — Branding logos, user avatars, private lease PDFs, and repair attachment buckets.
3. `003_chat_and_ai.sql` — Chat conversations, messages, and live Realtime updates.
4. `004_property_images_bucket.sql` — Public property gallery image bucket.
5. `005_rls_delete_policies.sql` — Admin delete protections for clients, inquiries, and tickets.

---

## Step 2: Load Encrypted Sample Data

Running the seeder populates a ready-to-explore demo portfolio (**Vanguard Realty Group**):

- **1 Confirmed Owner Account** ready to sign in and test the dashboard
- **3 Showcase Properties** (automatically pulling any images you uploaded into `property-images`)
- **4 Apartment Units** (`101`, `102`, `201`, `202`) across `Occupied`, `Vacant`, and `Reserved` states
- **3 CRM Clients** (`Elena Reyes`, `Marco Santos`, `Camille Navarro`) with encrypted contact details
- **2 Leases**, **3 Invoices** (`1 Overdue`, `2 Open`), **1 Viewing Inquiry**, and **1 Maintenance Ticket**

The seeder is **safe to re-run** (*idempotent*)—it updates existing demo rows cleanly rather than creating duplicates.

---

<details markdown="1">
<summary><strong>For Developers: Seeder Command & Clean Database Reset SQL</strong></summary>

### Run the Seeder

```bash
npm run seed --workspace=@real-estate/api
```

Check `apps/api/scripts/seed.ts` locally if you need to inspect or customize the seeded owner account credentials.

### Clean Wipe & Re-Seed (Optional)

Run this in Supabase SQL Editor if you want to clear all sample tables before re-running `seed`:

```sql
TRUNCATE TABLE
  public.chat_messages,
  public.conversations,
  public.payments,
  public.invoices,
  public.maintenance_tickets,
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
