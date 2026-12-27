# Database Migrations & Encrypted Seeding

Before running the API or web app against a new Supabase project, execute all SQL migrations in order and seed initial portfolio data using the encryption-aware TypeScript seeder.

---

## 1️⃣ Apply SQL Migrations (`supabase/migrations/`)

Run these 5 SQL scripts sequentially in the Supabase SQL Editor (or via Supabase CLI):

1. `supabase/migrations/001_initial_schema.sql` — Core tables, triggers, helper functions, and baseline RLS
2. `supabase/migrations/002_storage_buckets.sql` — `org-logos`, `avatars`, `lease-docs`, `maintenance-attachments`
3. `supabase/migrations/003_chat_and_ai.sql` — `conversations`, `chat_messages`, and `supabase_realtime` publication
4. `supabase/migrations/004_property_images_bucket.sql` — `property-images` public bucket and staff RLS policies
5. `supabase/migrations/005_rls_delete_policies.sql` — Admin `DELETE` policies on CRM, inquiries, and tickets

---

## 2️⃣ Run the Encrypted TypeScript Seeder

Because `apps/api` encrypts readable PII fields (`contact_phone`, `phone`, `notes`, `message`) with `FIELD_ENCRYPTION_KEY`, prefer `apps/api/scripts/seed.ts` over plain SQL seeding so every seeded row matches runtime decryption:

```bash
npm run seed --workspace=@real-estate/api
```

### What `apps/api/scripts/seed.ts` Provisions

- **Organization:** `Vanguard Realty Group` (`11111111-1111-1111-1111-111111111111`) with encrypted `contact_phone`.
- **Owner Auth Account & Profile:** Provisions a confirmed Supabase Auth user and `public.profiles` row (`role: 'owner'`).
- **3 Properties & Storage Image Resolution:** Automatically scans `property-images/<org_id>/<property_id>/` in Supabase Storage to populate `cover_image_url` and `gallery_urls` when uploaded images exist (falling back cleanly if the bucket folder is empty).
- **4 Units:** Units `101`, `102`, `201`, and `202` with correlated statuses (`occupied`, `vacant`, `reserved`).
- **3 CRM Clients:** `Elena Reyes`, `Marco Santos`, and `Camille Navarro` with encrypted `phone` and `notes`.
- **2 Leases & 3 Invoices:** 1 `active` lease, 1 `draft` lease, 1 `overdue` invoice, and 2 `open` invoices.
- **1 Viewing Inquiry & 1 Maintenance Ticket:** Inquiry with encrypted `phone` and `message`, plus an open sample ticket.

> [!TIP]
> `seed.ts` is idempotent (`upsert` + Auth user lookup/update). For demo login credentials, inspect your seeded owner account configuration in `apps/api/scripts/seed.ts` locally.

---

## 🧹 Clean Reset & Re-Seed (Optional)

If you need to wipe existing sample rows before re-seeding cleanly in SQL Editor:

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

Then re-run:

```bash
npm run seed --workspace=@real-estate/api
```

---

[⬅️ Environment Variables Reference](./b-environment-variables.md) | [Next ➡️ Production Deployment (Vercel, Render, Supabase)](./d-deployment-render-vercel.md)
