# What Information Is Stored

<p class="aio-lead">
Every property, apartment unit, client contact, contract, invoice, repair ticket, and live chat message lives cleanly in twelve organized database tables—each stamped with an organization ID so companies never cross paths.
</p>

---

## Information Groups at a Glance

| Group | What It Tracks | Everyday Example |
| :--- | :--- | :--- |
| **Company & People** (`organizations`, `profiles`) | Agency branding, currency, public site settings, staff/tenant accounts, and role labels | *Vanguard Realty Group*, owner email, logo URL, notification settings |
| **Properties & Units** (`properties`, `units`) | Buildings, homes, land, rental/sale prices, statuses (`Published`, `Draft`, `Archived`), and individual apartment units | *Solstice Residences Tower A* and its Unit `101` (`Occupied`) or `102` (`Vacant`) |
| **CRM & Inquiries** (`clients`, `viewing_inquiries`) | Leads, prospects, tenants, buyers, encrypted phone numbers, staff notes, and incoming viewing requests | Inquiry from *Camille Navarro* converted into a CRM Client |
| **Leases & Billing** (`leases`, `invoices`, `payments`) | Lease start/end dates, private contract files, monthly rent bills, and payment confirmation receipts | Active lease on Unit `101`, open monthly rent invoice, receipt `RCPT-2026-...` |
| **Maintenance & Chat** (`maintenance_tickets`, `conversations`, `chat_messages`) | Repair urgency, private damage photos, live support threads, AI on/off toggle, and message history | *Kitchen faucet slow drip* ticket + live WebSocket support chat |

---

## Built-In Database Automation

Behind the scenes, small database safeguards keep records trustworthy automatically:

- **Profile Field Lock:** Blocks regular users from editing their own `role`, company assignment, or active status.
- **Live Chat Ordering:** Updates each conversation's latest activity timestamp whenever a new message arrives so staff always see active threads at the top.

---

<details markdown="1">
<summary><strong>For Developers: Sequential SQL Migrations & Database Objects (supabase/migrations/)</strong></summary>

Apply these 5 migrations in exact numerical order on any fresh Supabase project:

| Order | Migration File | What It Creates |
| :--- | :--- | :--- |
| 1 | `001_initial_schema.sql` | Core tables (`organizations`, `profiles`, `properties`, `units`, `clients`, `viewing_inquiries`, `leases`, `invoices`, `payments`, `maintenance_tickets`), indexes, `guard_profile_restricted_fields()` trigger, `current_user_org_id()` / `current_user_role()` helpers, and RLS policies |
| 2 | `002_storage_buckets.sql` | Storage buckets `org-logos`, `avatars`, `lease-docs`, and `maintenance-attachments` with path-based RLS |
| 3 | `003_chat_and_ai.sql` | `conversations` and `chat_messages` tables, `touch_conversation_last_message()` trigger, RLS policies, and adds both tables to `supabase_realtime` publication |
| 4 | `004_property_images_bucket.sql` | Public `property-images` bucket (`10 MB` limit) with staff-only upload/update/delete policies |
| 5 | `005_rls_delete_policies.sql` | Admin-only (`owner`, `manager`) `DELETE` RLS policies for `clients`, `viewing_inquiries`, and `maintenance_tickets` |

</details>

---

[← Security & Data Protection](./index.md) · [Next: Permissions & Tenant Isolation →](b-rls-rbac-policies.md)
