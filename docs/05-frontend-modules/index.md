# 05 — Frontend Modules

`apps/web` (`@real-estate/web`) is built with **React 19**, **Vite 7**, **Tailwind CSS**, **Framer Motion**, **React Router v7**, **TanStack Query v5**, and **React Hook Form + Zod**, organized into distinct layouts and domain feature folders.

---

## 📚 Contents in This Section

| Document | Description |
| :--- | :--- |
| [Public Site & Scroll Parallax](./a-public-site-and-parallax.md) | Welcome page (`/`), 418-frame `<ScrollParallaxTour />`, light-toned architectural showcase, and `/properties` catalogue |
| [Team Dashboard & Property Drawer](./b-team-dashboard-and-property-drawer.md) | `DashboardLayout`, unified `<PropertyDrawer />`, Units manager, and cache invalidation strategy |
| [CRM Clients & Tenant Portal](./c-crm-clients-and-tenant-portal.md) | Bidirectional property/client cross-linking, `<QuickAssignModal />`, `<ClientDetailDrawer />`, and `/portal/*` |
| [Realtime Chat & AI Concierge](./d-realtime-chat-and-ai-concierge.md) | `<FloatingChatWidget />`, `useRealtimeChat` WebSocket + Presence hook, and dashboard human takeover |

---

[⬅️ API Reference](../04-api-reference/d-payments-maintenance-profiles-chat-storage-api.md) | [Next ➡️ Public Site & Scroll Parallax](./a-public-site-and-parallax.md)
