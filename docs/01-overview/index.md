# 01 — Platform Overview

Real Estate AIO is designed to eliminate fragmented spreadsheets, disconnected CRM lists, and static listing sites by giving real estate organizations an end-to-end operational core with multi-tenant isolation.

---

## 📚 Contents in This Section

| Document | Description |
| :--- | :--- |
| [Platform Features](./a-platform-features.md) | Summary of public listings, portfolio/unit management, CRM, billing, maintenance, and AI chat modules |
| [Roles & Personas](./b-roles-and-personas.md) | Breakdown of the four RBAC roles (`owner`, `manager`, `agent`, `tenant`) plus public unauthenticated visitors |

---

## 🎯 Architectural Goals

- **Multi-Tenant Organization Isolation:** Every domain table carries an `organization_id` foreign key enforced at both the API layer and PostgreSQL RLS policies.
- **Bidirectional Property ↔ Client Correlation:** Properties aggregate linked occupants and occupancy ratios, while CRM client profiles surface assigned residences, active leases, and upcoming expiry indicators.
- **Self-Service Operations:** Organization admins customize branding, logos, currency, and public site settings without developer intervention, while tenants and staff manage their own avatars and notification preferences safely.
- **Swappable Integrations:** Payment processing (`PaymentProvider`) and AI chat (`AiProvider`) are defined behind clean TypeScript interfaces so prototype or free-tier implementations can be swapped for production gateways without rewriting controllers or UI flows.

---

[⬅️ Home](../index.md) | [Next ➡️ Platform Features](./a-platform-features.md)
