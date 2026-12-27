# Real Estate AIO Documentation Portal

Welcome to the technical documentation for **Real Estate AIO (EstateOS)** — a multi-tenant Real Estate Portfolio & Property Management Platform built as a TypeScript monorepo.

---

## 📌 Project Metadata

| Field | Details |
| :--- | :--- |
| **Platform Name** | Real Estate AIO (EstateOS) |
| **Monorepo Workspaces** | `@real-estate/shared`, `@real-estate/api`, `@real-estate/web` |
| **Frontend Stack** | React 19, Vite 7, TypeScript, Tailwind CSS, shadcn/ui patterns, Framer Motion, TanStack Query v5, React Hook Form + Zod |
| **Backend Stack** | Node.js `>=20`, Express 4, TypeScript, Zod, Helmet, CORS, `express-rate-limit` |
| **Database & Platform** | Supabase (PostgreSQL, Auth, Storage, Realtime WebSockets) |
| **AI & Payments** | Swappable `AiProvider` (Gemini API default) & `PaymentProvider` (`PrototypePaymentProvider`) |
| **Security Highlights** | Supabase JWT + RBAC (`owner`, `manager`, `agent`, `tenant`), PostgreSQL RLS, Short-Lived Signed URLs, AES-256-GCM PII Encryption |
| **Hosting Targets** | Vercel (`apps/web`), Render (`apps/api` via `render.yaml`), Supabase Cloud |

---

## 🧭 Platform Overview

Real Estate AIO unifies three interfaces under a single multi-tenant organization architecture:

1. **Public Portfolio & Concierge (`/`, `/properties`, `/properties/:slug`):** Unauthenticated visitors explore published listings, experience a 418-frame WebP scroll-linked architectural hero, submit viewing inquiries, and chat with the AI concierge.
2. **Owner & Team Operations Dashboard (`/dashboard`):** Organization owners, managers, and agents manage properties, multi-unit inventories, CRM clients, viewing inquiries, leases, invoices, prototype payments, maintenance tickets, team invitations, and organization settings.
3. **Client & Tenant Self-Service Portal (`/portal`):** Tenants review active leases, pay open invoices with simulated checkout and receipts, file maintenance requests with private photo attachments, and manage their own profile settings.

---

## 📖 Suggested Reading Flow

1. Start with **[01 — Platform Overview](./01-overview/index.md)** to understand core modules and role capabilities.
2. Review **[02 — Architecture & Monorepo](./02-architecture/index.md)** for workspace boundaries and data-flow diagrams.
3. Inspect **[03 — Database & Security](./03-database-and-security/index.md)** for schema design, RLS/RBAC rules, Storage buckets, and AES-256-GCM encryption.
4. Use **[04 — API Reference](./04-api-reference/index.md)** as the route-by-route backend contract guide.
5. Explore **[05 — Frontend Modules](./05-frontend-modules/index.md)** for UI routes, state invalidation, and Realtime chat integration.
6. Follow **[06 — Development & Deployment](./06-development-and-deployment/index.md)** to configure environments, seed encrypted demo data, deploy to Vercel/Render, and keep the API warm.

---

## 🔗 Quick Links

- Root Repository Overview: `README.md` (at repository root)
- [System Architecture & Diagrams](./02-architecture/b-system-architecture.md)
- [AES-256-GCM Field Encryption](./03-database-and-security/d-field-encryption.md)
- [API Endpoints Reference](./04-api-reference/a-auth-health-and-errors.md)
- [Encrypted Database Seeding](./06-development-and-deployment/c-database-seeding.md)
- [Vercel, Render & Keep-Alive Setup](./06-development-and-deployment/d-deployment-render-vercel.md)

---

[Next ➡️ Platform Overview](./01-overview/index.md)
