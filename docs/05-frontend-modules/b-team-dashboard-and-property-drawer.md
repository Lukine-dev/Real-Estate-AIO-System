# Team Dashboard & Unified Property Drawer

<p class="aio-lead">
Staff members never need to hunt through five different popups to manage a building. Creating listings, editing prices, uploading photos, adding apartments, and assigning residents all happen inside one streamlined slide-over drawer.
</p>

<div class="aio-summary-box">
  <strong>Why it feels effortless:</strong> Everything stays connected in real time—updating a unit or assigning a tenant refreshes occupancy counters, client chips, and table badges everywhere at once without hitting refresh.
</div>

---

## Key Workspace Tools

- **Switchable Portfolio View:** Browse properties as visual photo cards or switch to a compact operations table with search, status filters (`Draft`, `Published`, `Leased`, `Sold`, `Archived`), and occupant chips.
- **One Unified Slide-Over Drawer:**
  1. **Overview & Details:** Auto-generates clean website links from the property title, uploads cover and gallery images, and toggles **Publish / Unpublish** in one click.
  2. **Units Manager:** Add, update, or delete apartments (`Vacant`, `Occupied`, `Reserved`, `Maintenance`) without leaving the property. For standalone houses or land lots without sub-units, you can assign a client directly.
  3. **Clients & Occupants:** View every tenant or buyer linked to the property and assign someone new inline.
- **Safe Actions:** Destructive actions confirm clearly first, prevent double-clicks while saving, and suggest **Archive** if active leases prevent deletion.

---

<details markdown="1">
<summary><strong>For Developers: Dashboard Routes, Drawer Architecture & Cache Keys</strong></summary>

### Authenticated Staff Routes (`ProtectedRoute` → `['owner', 'manager', 'agent']`)

- `/dashboard` (`DashboardOverviewPage.tsx`)
- `/dashboard/properties` (`DashboardPropertiesPage.tsx` + `PropertyDrawer.tsx`)
- `/dashboard/properties/:id` (`DashboardPropertyDetailPage.tsx`)
- `/dashboard/properties/:id/units` (`PropertyUnitsPage.tsx`)
- `/dashboard/clients` (`DashboardClientsPage.tsx`) · `/dashboard/inquiries` (`DashboardInquiriesPage.tsx`)
- `/dashboard/leases` (`DashboardLeasesPage.tsx`) · `/dashboard/documents` (`DashboardDocumentsPage.tsx` — Studio + System Docs)
- `/dashboard/tasks` (`DashboardTasksPage.tsx`) · `/dashboard/calendar` (`DashboardCalendarPage.tsx`) · `/dashboard/automations` (`DashboardAutomationsPage.tsx`)
- `/dashboard/invoices` (`DashboardInvoicesPage.tsx`) · `/dashboard/payments` (`DashboardPaymentsPage.tsx`) · `/dashboard/reports` (`DashboardReportsPage.tsx`)
- `/dashboard/maintenance` (`DashboardMaintenancePage.tsx` — Tickets & Vendors) · `/dashboard/chat` (`DashboardChatPage.tsx`)
- `/dashboard/team` (`DashboardTeamPage.tsx`) · `/dashboard/settings` (`OrgSettingsPage.tsx`) · `/dashboard/profile` (`ProfileSettingsPage.tsx`)
- Header **`NotificationBell`** (`NotificationDrawer.tsx`) polling unread alerts with one-click navigation across every route above

### Drawer & Cache Correlation

- **`PropertyDrawer.tsx`:** Consolidates `create | view | edit` modes, runs `form.reset(...)` inside `useEffect` whenever the drawer opens or `selectedProperty.id` changes, and normalizes nullable fields cleanly for React Hook Form + Zod.
- **`invalidatePortfolioQueries` (`apps/web/src/lib/queryKeys.ts`):** After any property, unit, client, inquiry, or lease mutation, simultaneously invalidates `['properties']`, `['properties', propertyId]`, `['units', propertyId]`, `['clients']`, `['clients', clientId]`, `['leases']`, and `['inquiries']`.

</details>

---

[← Public Showcase & Listings](./a-public-site-and-parallax.md) · [Next: Client CRM & Tenant Portal →](c-crm-clients-and-tenant-portal.md)
