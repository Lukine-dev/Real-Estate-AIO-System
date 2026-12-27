# Real Estate AIO — Portfolio & Property Management Platform

Multi-tenant real estate portfolio management, CRM, tenant portal, lease/billing workflow, and Gemini-powered live chat platform built as a TypeScript monorepo.

---

## 📘 Project Overview

**Real Estate AIO (EstateOS)** connects property owners, portfolio managers, leasing agents, prospective buyers/renters, and active tenants inside a single multi-tenant workspace backed by **Supabase** (PostgreSQL, Auth, Storage, Realtime), **Express + TypeScript** (`apps/api`), and **React + Vite** (`apps/web`).

- **Public Catalogue & Showcase (`/`, `/properties`, `/properties/:slug`):** Unauthenticated browsing of published listings with an interactive scroll-linked parallax architectural hero (`<ScrollParallaxTour />`) and viewing inquiry intake.
- **Owner & Team Dashboard (`/dashboard`):** Full CRUD for properties, units, CRM clients, viewing inquiries, leases, invoices, payments, maintenance tickets, team invites, organization branding, and human/AI chat handover.
- **Client & Tenant Portal (`/portal`):** Self-service access to active leases, open invoices, prototype payment checkout & receipts, maintenance requests, and profile preferences.
- **Security by Design:** Supabase JWT verification + RBAC middleware (`owner`, `manager`, `agent`, `tenant`), PostgreSQL Row Level Security (RLS), short-lived signed URLs for private buckets, and **AES-256-GCM field-level encryption** for sensitive PII columns.

---

## 📁 Repository Structure

```text
REAL-ESTATE AIO SYSTEM/
├── apps/
│   ├── api/                      # @real-estate/api — Express + TypeScript REST API & seeder
│   │   ├── scripts/seed.ts       # Idempotent encrypted seed script (uses FIELD_ENCRYPTION_KEY)
│   │   └── src/
│   │       ├── lib/crypto.ts     # AES-256-GCM field-level encryption & key rotation helper
│   │       ├── middleware/       # authenticate, requireRoles, rateLimiters, sanitize, errorHandler
│   │       └── modules/          # health, properties, clients, leases, maintenance, payments, profiles, chat, storage
│   └── web/                      # @real-estate/web — React 19 + Vite + Tailwind + Framer Motion
│       ├── public/frames/        # 418 WebP frames for scroll-linked architectural hero
│       ├── public/images/        # Curated showcase photography
│       └── src/
│           ├── components/       # UI primitives, ErrorBoundary, ProtectedRoute, ScrollParallaxTour
│           ├── features/         # public, auth, dashboard, portal, profile, chat
│           └── layouts/          # PublicLayout, DashboardLayout, PortalLayout
├── packages/
│   └── shared/                   # @real-estate/shared — Shared TypeScript enums, DTOs & Zod schemas
├── supabase/
│   ├── migrations/               # 001_initial_schema.sql .. 005_rls_delete_policies.sql
│   └── seed.sql                  # Baseline SQL seed reference
├── docs/                         # Structured MkDocs / GitHub Markdown documentation
├── .github/workflows/
│   ├── keep-alive.yml            # Scheduled /api/health ping for Render free tier
│   └── deploy-mkdocs.yml         # Strict MkDocs Material build & GitHub Pages deployment
├── render.yaml                   # Render blueprint for @real-estate/api
└── mkdocs.yml                    # Documentation site navigation and theme config
```

---

## 🏗️ Deployment Architecture

```mermaid
flowchart LR
    Browser["Web Browser<br/>Public · Dashboard · Portal"]
    Vercel["Vercel<br/>apps/web (React + Vite SPA)"]
    Render["Render<br/>apps/api (Express + TS)"]
    Supabase["Supabase Platform<br/>Postgres + Auth + Storage + Realtime"]
    Gemini["Gemini API<br/>(Optional AI Concierge)"]
    Cron["Keep-Alive Scheduler<br/>cron-job.org / GitHub Actions"]

    Browser -->|HTTPS SPA| Vercel
    Browser -->|HTTPS REST + Bearer JWT| Render
    Browser <-->|WebSocket Subscriptions| Supabase
    Render -->|Service Role / Scoped JWT<br/>AES-256-GCM Encrypt/Decrypt| Supabase
    Render -->|generateContent| Gemini
    Cron -->|GET /api/health| Render
```

---

## 🗺️ Documentation Map

Browse directly on GitHub or publish via MkDocs Material:

| Section | Focus | Start Here |
| :--- | :--- | :--- |
| **Documentation Home** | Executive overview, reading flow, and metadata | [`docs/index.md`](./docs/index.md) |
| **01 — Overview** | Core capabilities, modules, and RBAC user personas | [`docs/01-overview/index.md`](./docs/01-overview/index.md) |
| **02 — Architecture & Monorepo** | Workspace packages, layered backend, and end-to-end data flows | [`docs/02-architecture/index.md`](./docs/02-architecture/index.md) |
| **03 — Database & Security** | Migrations, RLS policies, private storage signed URLs, AES-256-GCM encryption | [`docs/03-database-and-security/index.md`](./docs/03-database-and-security/index.md) |
| **04 — API Reference** | Auth, `/api/health`, rate limiting, error format, and every REST module | [`docs/04-api-reference/index.md`](./docs/04-api-reference/index.md) |
| **05 — Frontend Modules** | Parallax hero, `<PropertyDrawer />`, CRM cross-links, Portal, AI Chat | [`docs/05-frontend-modules/index.md`](./docs/05-frontend-modules/index.md) |
| **06 — Development & Deployment** | Local setup, env vars, encrypted seeding, Vercel/Render deploy, keep-alive | [`docs/06-development-and-deployment/index.md`](./docs/06-development-and-deployment/index.md) |

---

## 🚀 Quick Start (Local Development)

### Prerequisites

- **Node.js `>= 20.0.0`** and npm workspaces
- A **Supabase** project with SQL migrations `001`–`005` applied

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy the example files and populate placeholder values with your own project credentials (never commit `.env` files):

- [`apps/api/.env.example`](./apps/api/.env.example) → `apps/api/.env`
- [`apps/web/.env.example`](./apps/web/.env.example) → `apps/web/.env`

See [Environment Variables Reference](./docs/06-development-and-deployment/b-environment-variables.md) for key generation commands and production rules.

### 3. Build Shared Types, Seed Data & Start Dev Servers

```bash
npm run build:shared
npm run seed --workspace=@real-estate/api
npm run dev
```

- Web SPA: `http://localhost:5173`
- API server: `http://localhost:4000` (`GET /api/health`)

---

## 🌐 Documentation Site (MkDocs Material)

This repository includes a complete [`mkdocs.yml`](./mkdocs.yml) configuration and GitHub Pages workflow (`.github/workflows/deploy-mkdocs.yml`):

```bash
pip install mkdocs mkdocs-material
mkdocs serve
```

> [!IMPORTANT]
> Never commit real API keys, Supabase service role tokens, database passwords, or `FIELD_ENCRYPTION_KEY` values to Markdown files, code, or git history. Always reference placeholders such as `<your-supabase-url>` and `<your-64-hex-encryption-key>`.

---

## ✅ Quick Verification Checklist

- `npm run build` compiles `@real-estate/shared`, `@real-estate/api`, and `@real-estate/web`.
- `npm run typecheck` passes across all three workspaces.
- `GET /api/health` responds with `200 OK` before auth and strict rate limiters.
- `mkdocs build --strict` builds cleanly when publishing documentation to GitHub Pages.
