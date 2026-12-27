# What Real Estate AIO Does

<p class="aio-lead">
Real Estate AIO covers the complete lifecycle of a property—from first public inquiry to signed lease, monthly rent collection, maintenance care, and resident messaging.
</p>

---

## 1. Public Showcase & Listing Catalogue

Turn static real estate photos into an inviting digital storefront for prospective renters and buyers:

- **Guided Visual Welcome:** Scrolling down the welcome page moves smoothly through a full-frame architectural walkthrough before revealing featured listings and quick filters.
- **Instant Property Search:** Visitors can filter available rentals and sales by location, property category (residential, commercial, industrial, land, or mixed-use), and keyword—without creating an account.
- **Viewing Request Forms:** Interested prospects submit viewing requests directly from any listing page, which flow straight into your staff inbox.

---

## 2. Portfolio, Units & the Unified Property Drawer

Manage single homes, land parcels, and multi-unit apartment buildings from one consistent screen:

- **Flexible Views:** Switch between a visual card gallery and a compact operations table showing status badges (`Draft`, `Published`, `Leased`, `Sold`, `Archived`) and occupancy counts.
- **Everything Inside One Slide-Over Drawer:** Click any property to view details, edit pricing or photos, add/update apartments, and assign occupants in one place—no bouncing between popups.
- **Safe Archiving:** If a building still has active leases attached, the system blocks accidental deletion and offers a safe **Archive** option so financial history is preserved.

---

## 3. Client Directory (CRM) & Inquiry Pipeline

Keep track of leads, prospects, active tenants, and buyers with zero guesswork:

- **Inquiry-to-Client Conversion:** Move new viewing requests through `New` → `Contacted` → `Scheduled` → `Closed`, assign an agent, and convert qualified leads into permanent client records in one click.
- **Bidirectional Cross-Links:** Open a property to see every resident living there, or open a client profile to see their exact unit, lease timeline, and expiring-soon alerts.
- **Conflict Prevention:** Trying to assign a second active tenant to an already-occupied apartment triggers a clear conflict alert automatically.

---

## 4. Leases, Invoices & Prototype Payments

Connect contracts directly to unit availability and billing:

- **Automated Unit Statuses:** Activating a lease marks a unit **Occupied**; saving a draft marks it **Reserved**; ending the last active lease marks it **Vacant** again.
- **Private Contract Vault:** Lease PDFs stay locked inside private storage—only authorized staff and the assigned tenant can open them via temporary secure links.
- **Built-In Payment Simulation:** Tenants review open or overdue invoices, test payment methods (card, bank transfer, wallet), and download itemized receipts.

---

## 5. Maintenance Care & Self-Service Profiles

- **Photo-Backed Repair Tickets:** Tenants submit repair requests with urgency levels (`Low`, `Medium`, `High`, `Urgent`) and private photos; staff triage, assign team members, and close resolved jobs.
- **Self-Service Organization & Personal Settings:** Owners/managers upload company logos and configure currency/contact details, while every user manages their own name, avatar, and notification preferences.

---

## 6. Live Chat & AI Concierge

- **Instant Question Answering:** A built-in chat assistant answers public and tenant questions using live property details and lease context—24 hours a day.
- **Human Takeover Anytime:** Staff can pause the AI assistant on any conversation with one switch and reply personally in real time.

---

<details markdown="1">
<summary><strong>For Developers: Module Mapping & Technical Identifiers</strong></summary>

| Capability | Frontend Feature / Route | Backend Module (`apps/api/src/modules/`) |
| :--- | :--- | :--- |
| Public Showcase & Listings | `/` (`HomePage.tsx` + `ScrollParallaxTour.tsx`), `/properties`, `/properties/:slug` | `properties` (`/public`, `/public/:slug`, `/inquiries`) |
| Unified Portfolio & Units | `/dashboard/properties`, `PropertyDrawer.tsx`, `PropertyUnitsPage.tsx` | `properties` (`GET/POST/PATCH/DELETE` + `/:id/units`) |
| CRM Clients & Inquiries | `/dashboard/clients`, `/dashboard/inquiries`, `QuickAssignModal.tsx` | `clients` (`/clients`, `/inquiries`, `/clients/quick-assign`) |
| Leases, Invoices & Payments | `/dashboard/leases`, `/dashboard/invoices`, `/portal/payments` | `leases`, `payments` (`PrototypePaymentProvider`) |
| Maintenance & Profiles | `/dashboard/maintenance`, `/portal/maintenance`, `/dashboard/settings`, `/portal/profile` | `maintenance`, `profiles`, `storage` (signed URLs) |
| Live Chat & AI | `FloatingChatWidget.tsx`, `useRealtimeChat.ts`, `/dashboard/chat` | `chat` (`GeminiAiProvider` + `supabase_realtime`) |

</details>

---

[← Getting Started](./index.md) · [Next: Who Uses the Platform →](b-roles-and-personas.md)
