# Client CRM & Tenant Portal

<p class="aio-lead">
Real Estate AIO bridges internal relationship management with a calm, self-service portal for residents—so staff always know where a client lives and tenants can handle leases, bills, and repairs without calling the office.
</p>

---

## 1. Bidirectional Client CRM (`/dashboard/clients`)

- **Property / Residence Column:** Every row in the client directory displays which building and unit the person occupies (or *"Unassigned"* with a quick **Assign Property** button).
- **Lead Intelligence & Message Timeline:** Client drawers surface `lead_score`, `tags`, `preferred_location`, `budget_max`, and a **Messages & Sequences** timeline tracking automated follow-ups right in-app.
- **One-Click Inquiry Conversion:** Turn a new viewing request into a CRM client record in one step, then link a lease right away via the Quick Assign modal.
- **Built-In Conflict & Expiry Alerts:** Warns staff before assigning a second active tenant to an occupied unit, and highlights leases expiring within 30 days.
- **Plain-Language Tooltips Everywhere:** Helpful `?` info icons explain everyday terms like *Slug*, *Publish vs. Archive*, and *Draft Lease* on hover or mobile tap so non-technical team members feel confident immediately.

---

## 2. Self-Service Tenant Portal (`/portal/*`)

Once a tenant signs in, they enter a focused, clutter-free portal showing only their own home and tasks:

| Portal Screen | What the Tenant Can Do |
| :--- | :--- |
| **My Home & Leases** (`/portal`) | Review active or draft lease dates, monthly rent, and preview their private lease PDF inside an in-app modal |
| **Invoices & Payments** (`/portal/payments`) | Check open or overdue bills, test payment checkout (`Prototype Card`, `Bank Transfer`, `Wallet`), and print receipts |
| **Maintenance Requests** (`/portal/maintenance`) | Submit repair tickets with urgency tags and private photo attachments (previewed in-app), and track repair progress |
| **My Profile** (`/portal/profile`) | Update display name, phone number, profile photo, and notification preferences safely |

---

<details markdown="1">
<summary><strong>For Developers: CRM, Tooltip & Portal Components</strong></summary>

- **CRM Components (`apps/web/src/features/dashboard/`):** `DashboardClientsPage.tsx`, `ClientDetailDrawer.tsx`, `QuickAssignModal.tsx`, `DashboardInquiriesPage.tsx`.
- **Accessibility Tooltips (`apps/web/src/components/ui/tooltip.tsx`):** Backed by `@radix-ui/react-tooltip` (`<TooltipProvider>` at app root) exposing `<HelpTip text="..." />` and `<Tip>`.
- **Portal Feature Pages (`apps/web/src/features/portal/` & `profile/`):** `PortalLayout.tsx`, `PortalOverviewPage.tsx`, `PortalPaymentsPage.tsx`, `PortalMaintenancePage.tsx`, `ProfileSettingsPage.tsx`.

</details>

---

[← Team Dashboard & Property Drawer](./b-team-dashboard-and-property-drawer.md) · [Next: Live Chat & AI Concierge →](d-realtime-chat-and-ai-concierge.md)
