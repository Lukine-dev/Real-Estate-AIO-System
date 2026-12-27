# CRM Clients & Tenant Portal

Real Estate AIO connects internal CRM management with tenant self-service using shared DTOs, plain-language accessibility tooltips, and role-scoped Portal pages.

---

## 🤝 Bidirectional CRM & `<QuickAssignModal />`

- **In Clients (`DashboardClientsPage.tsx` & `<ClientDetailDrawer />`):**
  - Displays a **Property / Residence** column showing assigned property title and unit number (or `"Unassigned"` with a quick **`Assign Property`** trigger).
  - Surfaces lease dates, lease expiry highlights, and direct links back to `/dashboard/properties/:id`.
- **In `<QuickAssignModal />`:**
  - Lets staff link an existing CRM client to a property/unit and select `active` or `draft` lease status.
  - Warns clearly if an already-occupied unit is targeted so staff do not create conflicting active leases accidentally.
- **Plain-Language Accessibility (`components/ui/tooltip.tsx`):**
  - Wrapped at app root with `<TooltipProvider>`, using `<HelpTip text="..." />` and `<Tip>` helpers around technical labels (such as Slug, Listing Type, Unit Status, Publish vs. Archive, and Draft Lease) for non-technical operators on desktop hover/focus and mobile tap.

---

## 🏠 Client / Tenant Portal (`/portal/*`)

Rendered inside `PortalLayout.tsx` and accessible to authenticated `tenant` users (plus staff previews):

| Route | Component | Capabilities |
| :--- | :--- | :--- |
| `/portal` | `PortalOverviewPage.tsx` | Displays the tenant's active/draft leases, private signed lease PDF viewer (`lease-docs`), and quick portal metrics |
| `/portal/payments` | `PortalPaymentsPage.tsx` | Lists tenant invoices (`open`, `overdue`, `paid`), initiates `PrototypePaymentProvider` checkout, lets testers simulate success/failure, and opens itemized receipts |
| `/portal/maintenance` | `PortalMaintenancePage.tsx` | Submits maintenance tickets with priority selection and private image/PDF attachments uploaded via signed URLs (`maintenance-attachments`) |
| `/portal/profile` | `ProfileSettingsPage.tsx` | Self-service profile form for full name, phone, avatar upload (`avatars`), and notification settings |

---

[⬅️ Team Dashboard & Property Drawer](./b-team-dashboard-and-property-drawer.md) | [Next ➡️ Realtime Chat & AI Concierge](./d-realtime-chat-and-ai-concierge.md)
