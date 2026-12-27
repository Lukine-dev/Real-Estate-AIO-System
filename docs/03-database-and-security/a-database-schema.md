# Database Schema

All schema changes are managed as ordered SQL migrations under `supabase/migrations/`.

---

## 📜 Migration Order

| Migration File | Purpose |
| :--- | :--- |
| `001_initial_schema.sql` | Core multi-tenant tables, indexes, RLS helper functions, profile protection trigger, and baseline RLS policies |
| `002_storage_buckets.sql` | Creates `org-logos`, `avatars`, `lease-docs`, and `maintenance-attachments` buckets with folder-scoped policies |
| `003_chat_and_ai.sql` | Adds `conversations` and `chat_messages`, timestamp trigger, chat RLS policies, and enables `supabase_realtime` |
| `004_property_images_bucket.sql` | Creates public `property-images` bucket (`10 MB` limit) with staff-only upload/update/delete policies |
| `005_rls_delete_policies.sql` | Adds admin-only (`owner`, `manager`) `DELETE` RLS policies for `clients`, `viewing_inquiries`, and `maintenance_tickets` |

---

## 🗄️ Core Tables Overview

### 1. Tenant & Identity Tables

- **`public.organizations`:** Stores tenant workspace metadata (business name, URL slug, encrypted `contact_phone`, contact email, address, currency, logo path, and `settings` JSONB for self-service branding/public site settings).
- **`public.profiles`:** Linked 1:1 to `auth.users(id)`. Stores `organization_id`, `role` (`owner`, `manager`, `agent`, `tenant`), `full_name`, `email`, encrypted `phone`, `avatar_url`, notification preferences, and `is_active`.

### 2. Portfolio, CRM & Operations Tables

- **`public.properties`:** Multi-tenant listings (`property_type`, `listing_type`, `status`, title, slug, pricing, location, specs, amenities, `cover_image_url`, and `gallery_urls`).
- **`public.units`:** Sub-units attached to a `property_id` (e.g., apartments/condos) with `unit_number`, rent/pricing, and correlated `status` (`vacant`, `occupied`, `maintenance`, `reserved`).
- **`public.clients`:** CRM leads, prospects, tenants, and buyers with optional link to `user_id` and encrypted `phone` and `notes`.
- **`public.viewing_inquiries`:** Unauthenticated/public viewing requests tied to a property/organization with status pipeline (`new`, `contacted`, `scheduled`, `closed`), optional assigned agent, and encrypted `phone` and `message`.
- **`public.leases`:** Contractual link connecting `organization_id`, `property_id`, optional `unit_id`, `client_id`, optional `tenant_user_id`, lease dates, `status` (`draft`, `active`, `expired`, `terminated`), and private `document_path` in `lease-docs`.
- **`public.invoices` & `public.payments`:** Lease/tenant billing records (`draft`, `open`, `paid`, `overdue`, `void`) and provider transaction records (`provider_reference`, `receipt_number`, `payment_method`, `status`, `metadata`).
- **`public.maintenance_tickets`:** Tenant/staff issue tracker tied to properties/units with `priority` (`low`, `medium`, `high`, `urgent`), `status` (`open`, `in_progress`, `resolved`, `closed`), and private attachment paths (`maintenance-attachments`).

### 3. Real-Time Chat & AI Tables (`003_chat_and_ai.sql`)

- **`public.conversations`:** Tracks `public_inquiry` and `tenant_support` chat threads, optional `participant_user_id`, linked property context, and the `ai_enabled` toggle.
- **`public.chat_messages`:** Stores participant, staff, and AI messages. Trigger `touch_conversation_last_message()` keeps parent conversation ordering updated automatically. Both tables are registered in the `supabase_realtime` publication.

---

## ⚙️ Key Database Triggers & Helpers

- **`guard_profile_restricted_fields()`:** PostgreSQL `BEFORE UPDATE` trigger on `public.profiles` preventing non-admin self-service updates from mutating `role`, `organization_id`, or `is_active`.
- **`public.current_user_org_id()` & `public.current_user_role()`:** Security-definer SQL helper functions used across RLS policies to resolve the authenticated caller's tenant and role efficiently.
- **`touch_conversation_last_message()`:** Updates conversation activity timestamps whenever a new `chat_messages` row is inserted.

---

[⬅️ Section Index](./index.md) | [Next ➡️ RLS & RBAC Policies](./b-rls-rbac-policies.md)
