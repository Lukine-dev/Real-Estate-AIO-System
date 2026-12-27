# Platform Features

This page catalogs the implemented functional modules across `@real-estate/web`, `@real-estate/api`, and `supabase`.

---

## 🌐 1. Public Showcase & Listing Catalogue

- **Scroll-Linked Architectural Hero (`/`):** Interactive `<ScrollParallaxTour />` component scrubbing 418 compressed WebP frames (`apps/web/public/frames/house-tour/`) using Framer Motion (`useScroll` + `useSpring`) with `prefers-reduced-motion` fallback and light-toned showcase cards.
- **Filterable Catalogue (`/properties`):** Unauthenticated browsing of `published` listings filtered by search query, city, listing type (`rent` | `sale`), and property type (`residential`, `commercial`, `industrial`, `land`, `mixed_use`).
- **Listing Detail & Viewing Intake (`/properties/:slug`):** Displays gallery images, property specs, available unit breakdown, and a rate-limited viewing inquiry submission form (`POST /api/properties/inquiries`).

---

## 🏢 2. Portfolio, Units & Unified Property Drawer

- **Grid & Compact Table Views:** Switchable portfolio view with search, status filters (`draft`, `published`, `leased`, `sold`, `archived`), occupancy ratios, and linked client chips.
- **Unified `<PropertyDrawer />`:** Single slide-over workspace supporting `create`, `view`, and `edit` modes with three tabs:
  1. **Overview & Details:** Auto-generated slugs, pricing, specs, amenities, and direct signed uploads to the public `property-images` bucket.
  2. **Units Manager:** Inline creation, status toggling (`vacant`, `occupied`, `reserved`, `maintenance`), and deletion guards when active leases exist.
  3. **Clients & Occupants:** Displays tenants/buyers linked via leases, conflict checks for occupied units, and inline quick-assign lease creation.

---

## 👥 3. CRM Clients & Viewing Inquiries Pipeline

- **Encrypted Client Profiles (`/dashboard/clients`):** Stores sensitive `phone` and `notes` values encrypted at rest with AES-256-GCM while displaying linked properties and lease status.
- **Inquiry Pipeline (`/dashboard/inquiries`):** Tracks public inquiries through `new` → `contacted` → `scheduled` → `closed`, supports agent assignment, and enables one-click conversion of an inquiry into a CRM client record (`POST /api/inquiries/:id/convert`).
- **Quick-Assign Lease Flow (`POST /api/clients/quick-assign`):** Connects a client to a property or vacant unit in one step and automatically updates unit status and client classification (`tenant` or `buyer`).

---

## 📄 4. Leases, Invoices & Prototype Payments

- **Lease Lifecycle (`/dashboard/leases`):** Associates an organization's property/unit and client, stores private lease PDFs in the `lease-docs` bucket (accessed solely via short-lived signed URLs), and synchronizes unit occupancy state.
- **Invoicing (`/dashboard/invoices`):** Supports `draft`, `open`, `paid`, `overdue`, and `void` invoice statuses.
- **Prototype Checkout (`/portal/payments` & `/dashboard/payments`):** Uses `PrototypePaymentProvider` implementing `PaymentProvider` to create simulated checkout sessions (`proto_*`), confirm success or failure outcomes, mark paid invoices automatically, and build itemized payment receipts (`RCPT-YYYY-XXXXXX`).

---

## 🛠️ 5. Maintenance & Self-Service Profiles

- **Maintenance Tickets (`/dashboard/maintenance`, `/portal/maintenance`):** Tenants submit prioritized requests (`low`, `medium`, `high`, `urgent`) with private file attachments in `maintenance-attachments`; staff triage, assign agents, and resolve tickets.
- **Organization Branding (`/dashboard/settings`):** `owner` and `manager` roles configure business name, encrypted contact phone, currency, `org-logos` branding, and JSONB public settings.
- **Personal Profiles (`/dashboard/profile`, `/portal/profile`):** Authenticated users update display name, encrypted phone, `avatars` photo, and notification preferences. Database trigger `guard_profile_restricted_fields()` prevents self-escalation of `role`, `organization_id`, or `is_active`.

---

## 🤖 6. Real-Time Chat & Gemini AI Concierge

- **Supabase Realtime Subscriptions:** `conversations` and `chat_messages` are added to the `supabase_realtime` publication with typing/presence support in `useRealtimeChat.ts`.
- **Swappable AI Assistant (`GeminiAiProvider`):** Defaults to `GEMINI_MODEL=gemini-2.5-flash` (with a deterministic local fallback if `GEMINI_API_KEY` is omitted or upstream returns an error) grounded in live property and tenant lease summaries.
- **Human Takeover Toggle:** Staff (`owner`, `manager`, `agent`) can toggle `ai_enabled` per conversation via `PATCH /api/chat/conversations/:id/ai-toggle`.

---

[⬅️ Section Index](./index.md) | [Next ➡️ Roles & Personas](./b-roles-and-personas.md)
