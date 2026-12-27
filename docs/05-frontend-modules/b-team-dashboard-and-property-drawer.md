# Team Dashboard & Unified Property Drawer

Authenticated staff (`owner`, `manager`, `agent`) operate inside `DashboardLayout.tsx`, guarded by `<ProtectedRoute>`.

---

## 🧭 Dashboard Routes (`apps/web/src/App.tsx`)

| Route | Feature Page | Key Capabilities |
| :--- | :--- | :--- |
| `/dashboard` | `DashboardOverviewPage.tsx` | Portfolio KPIs, occupancy overview, recent activity |
| `/dashboard/properties` | `DashboardPropertiesPage.tsx` | Grid/Table view toggle, search/status filters, linked client chips, opens `<PropertyDrawer />` |
| `/dashboard/properties/:id` | `DashboardPropertyDetailPage.tsx` | Direct URL detail view synchronized with the same property payload |
| `/dashboard/properties/:id/units` | `PropertyUnitsPage.tsx` | Standalone property units view |
| `/dashboard/clients` | `DashboardClientsPage.tsx` | Encrypted CRM directory with Property/Residence column |
| `/dashboard/inquiries` | `DashboardInquiriesPage.tsx` | Viewing inquiry pipeline & one-click conversion to CRM Client |
| `/dashboard/leases` | `DashboardLeasesPage.tsx` | Lease contracts, private `lease-docs` uploads & signed previews |
| `/dashboard/invoices` | `DashboardInvoicesPage.tsx` | Create/void invoices and status filtering |
| `/dashboard/payments` | `DashboardPaymentsPage.tsx` | Organization transaction log & receipts |
| `/dashboard/maintenance` | `DashboardMaintenancePage.tsx` | Triage, assign, and resolve tenant maintenance tickets |
| `/dashboard/team` | `DashboardTeamPage.tsx` | Admin invites, role switches, activation toggles (`owner`/`manager`) |
| `/dashboard/chat` | `DashboardChatPage.tsx` | Staff inbox with live `ai_enabled` toggle & Realtime replies |
| `/dashboard/settings` | `OrgSettingsPage.tsx` | Self-service organization branding, logo upload (`org-logos`), currency, public JSONB settings |
| `/dashboard/profile` | `ProfileSettingsPage.tsx` | Staff self-service profile, avatar, and notification preferences |

---

## 🪟 Unified `<PropertyDrawer />` (`features/dashboard/PropertyDrawer.tsx`)

Property Create, View, Edit, Unit CRUD, Client Assignment, Archive, and Delete actions are consolidated into one slide-over `<PropertyDrawer />`:

- **Stale State Prevention:** Resets React Hook Form defaults cleanly via `useEffect` whenever the drawer opens or the active `property.id` changes, normalizing nullable database values so edit forms never stall.
- **Sticky Action Header:** Status badge, quick **Publish / Unpublish** toggle, `Edit / Save` toggle, and inline confirmation for **Delete** (with **Archive** offered immediately if active leases block deletion).
- **Three Coordinated Tabs:**
  1. **Overview & Details:** Slug auto-generation, specs, amenities, and direct signed uploads to `property-images`.
  2. **Units:** Inline unit creation, rent/status updates (`vacant`, `occupied`, `reserved`, `maintenance`), and deletion guards.
  3. **Clients & Occupants:** Displays linked occupants grouped with lease status and triggers `<QuickAssignModal />` inline.

---

## 🔁 Shared Query Cache Correlation (`lib/queryKeys.ts`)

Every property, unit, client, inquiry, or lease mutation invokes `invalidatePortfolioQueries(queryClient, { propertyId, clientId })`, simultaneously refreshing:

- `['properties']` and `['properties', propertyId]`
- `['units', propertyId]` (or `['units']`)
- `['clients']` and `['clients', clientId]`
- `['leases']` and `['inquiries']`

---

[⬅️ Public Site & Scroll Parallax](./a-public-site-and-parallax.md) | [Next ➡️ CRM Clients & Tenant Portal](./c-crm-clients-and-tenant-portal.md)
