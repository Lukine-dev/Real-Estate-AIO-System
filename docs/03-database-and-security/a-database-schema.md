# What Information Is Stored

<p class="aio-lead">
Every property, unit, client contact, contract, document, schedule slot, expense, repair ticket, and notification lives inside organized PostgreSQL tables—each stamped with an organization ID so companies never cross paths.
</p>

---

## Information Groups at a Glance

| Group | What It Tracks | Everyday Example |
| :--- | :--- | :--- |
| **Company & People** (`organizations`, `profiles`, `notifications`) | Agency branding, currency, staff/tenant roles, and in-app notification alerts | *Vanguard Realty Group*, owner email, unread bell alerts |
| **Properties & Units** (`properties`, `units`) | Buildings, homes, land, rental/sale prices, statuses, and apartment inventory | *Solstice Residences Tower A* and Unit `101` (`Occupied`) |
| **CRM & Follow-Ups** (`clients`, `viewing_inquiries`, `automation_sequences`, `sequence_enrollments`, `message_logs`) | Leads with budget/tags/score, drip sequences, and automated outbound message logs | Inquiry from *Camille Navarro* enrolled in a 2-step follow-up sequence |
| **Leases, Tasks & Document Studio** (`leases`, `deal_stage_templates`, `tasks`, `documents`) | Lease terms (`draft`, `pending_signature`, `active`), milestone checklists, and signed in-app documents | Executed Lease Agreement signed on the canvas pad |
| **Vendors, Maintenance & Scheduling** (`vendors`, `maintenance_tickets`, `agent_availability`, `appointments`) | Encrypted contractor contacts, ticket costs, agent viewing hours, and booked appointments | *Bicol Metro Plumbing* assigned to ticket + confirmed Saturday viewing |
| **Financials & Chat** (`invoices`, `payments`, `expenses`, `kpi_snapshots`, `conversations`, `chat_messages`) | Rent bills, payments, property expenses, KPI history, and live AI/staff support chats | Resolved repair cost auto-logged as an Expense + monthly NOI snapshot |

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
| 1 | `001_initial_schema.sql` | Core tables (`organizations`, `profiles`, `properties`, `units`, `clients`, `viewing_inquiries`, `leases`, `invoices`, `payments`, `maintenance_tickets`), indexes, triggers, and baseline RLS |
| 2 | `002_automation_and_docs.sql` | Lead capture fields on `clients`, `pending_signature` lease stage, `automation_sequences`, `sequence_enrollments`, `message_logs`, `deal_stage_templates`, `tasks`, `documents`, `vendors`, `agent_availability`, `appointments`, `expenses`, `kpi_snapshots`, and `notifications` |
| 3 | `002_storage_buckets.sql` | Storage buckets `org-logos`, `avatars`, `lease-docs`, and `maintenance-attachments` with path-based RLS |
| 4 | `003_chat_and_ai.sql` | `conversations` and `chat_messages` tables, `touch_conversation_last_message()` trigger, RLS policies, and adds both tables to `supabase_realtime` publication |
| 5 | `004_property_images_bucket.sql` | Public `property-images` bucket (`10 MB` limit) with staff-only upload/update/delete policies |
| 6 | `005_rls_delete_policies.sql` | Admin-only (`owner`, `manager`) `DELETE` RLS policies for `clients`, `viewing_inquiries`, and `maintenance_tickets` |

</details>

---

[← Security & Data Protection](./index.md) · [Next: Permissions & Tenant Isolation →](b-rls-rbac-policies.md)
