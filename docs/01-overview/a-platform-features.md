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

## 3. Automated Lead Capture, CRM & Follow-Ups

Keep track of leads, prospects, active tenants, and buyers with zero manual entry:

- **Auto-Capture & Smart Tagging:** Public property inquiries and external webhook leads automatically create or match a CRM client record, tag by listing type/location/budget, score lead completeness, assign an agent round-robin, and log an instant reply containing an in-app viewing booking link.
- **Drip Sequences & Message Timeline:** Manage multi-step follow-up sequences (`/dashboard/automations`) using merge tokens like `{{client_name}}` and `{{booking_link}}`, and inspect every email/SMS logged directly inside each client's drawer.
- **Bidirectional Cross-Links & Conflict Prevention:** Open a property to see every resident living there, open a client profile to view their unit and expiring-soon alerts, and get automatic conflict warnings before double-booking an occupied unit.

---

## 4. Leases, Tasks, Document Studio & In-App Signing

- **Automated Unit Statuses & Checklists:** Updating a lease (`Draft` → `Pending Signature` → `Active`) reserves or occupies the unit automatically and generates milestone transaction tasks (`/dashboard/tasks`) from customizable Deal Stage Templates.
- **In-App Document Studio (`/dashboard/documents`):** Generate Lease Agreements, Offer Sheets, Move-In Checklists, and Welcome Packets populated from live CRM/lease data, preview side by side, and collect digital signatures on a built-in canvas pad—with zero redirects to external tools.
- **Built-In Team Playbooks:** Store and edit internal team guides right alongside contracts inside the *System Documentation* tab.
- **Invoices & Prototype Checkout (`/portal/payments`):** Tenants review open/overdue bills, test checkout methods, and download receipts, while staff can record manual bank/cash/check settlements directly into the ledger.

---

## 5. Viewing Scheduler, Vendor Maintenance & KPI Reports

- **In-App Calendar & Public Slot Booking (`/dashboard/calendar`, `/properties/:slug?book=true`):** Configure agent availability hours and let prospects self-book open 1-hour viewing slots directly on property pages.
- **Vendor Directory & Auto-Expenses (`/dashboard/maintenance`):** Manage contractors (with encrypted contact details), dispatch vendors on repair tickets, track estimated vs. actual costs, preview tenant attachments inside an in-app modal, and automatically create property expense records when resolved tickets have an actual cost.
- **Financial & KPI Reports (`/dashboard/reports`):** Track real-time occupancy, lead conversion, rent collected vs. overdue, maintenance spend, operating expenses, and Net Operating Income (NOI), save historical KPI snapshots, and download CSV accounting ledgers.
- **In-App Notification Bell:** Header bell alerts staff and tenants to new leads, task deadlines, upcoming viewings, lease renewal windows (`60/30/14` days), and signed documents.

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
| CRM Clients, Leads & Sequences | `/dashboard/clients`, `/dashboard/inquiries`, `/dashboard/automations` | `clients`, `automations` (`/sequences`, `/jobs/run-automations`) |
| Leases, Tasks & Document Studio | `/dashboard/leases`, `/dashboard/tasks`, `/dashboard/documents` | `leases`, `tasks`, `documents` |
| Scheduling, Maintenance & Vendors | `/dashboard/calendar`, `/dashboard/maintenance`, `/portal/maintenance` | `scheduling` (`/appointments`), `maintenance`, `vendors`, `storage` |
| Billing, Reports & Notifications | `/dashboard/invoices`, `/dashboard/reports`, `/portal/payments`, `NotificationBell` | `payments`, `reports` (`/reports`, `/expenses`), `notifications` |
| Profiles, Live Chat & AI | `/dashboard/settings`, `/portal/profile`, `FloatingChatWidget.tsx`, `/dashboard/chat` | `profiles`, `chat` (`GeminiAiProvider` + `supabase_realtime`) |

</details>

---

[← Getting Started](./index.md) · [Next: Who Uses the Platform →](b-roles-and-personas.md)
