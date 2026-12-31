# Real Estate AIO — Portfolio & Property Management Platform

An all-in-one platform that brings your public property website, internal leasing team dashboard, tenant portal, payment tracking, and AI assistant together in one place.

---

## Welcome

Whether you are **managing buildings**, **onboarding tenants**, or **building and hosting the software**, Real Estate AIO keeps every property, unit, lease, client, and conversation synchronized automatically across a single system.

### What You Can Do With It

- **Showcase Properties Publicly:** Give prospects an interactive architectural walkthrough, searchable rental/sales listings, and an instant viewing request form.
- **Run Operations From One Dashboard:** Manage properties, apartments/units, CRM contacts, automated lead follow-ups, transaction tasks, leases, invoices, vendor-assigned maintenance, KPI reports, and team permissions—100% inside the app with zero external redirects.
- **Draft & Sign Contracts In-App:** Generate leases, offer sheets, checklists, and welcome packets from live CRM data and collect digital signatures right inside Document Studio.
- **Schedule Viewings Effortlessly:** Configure agent viewing hours and let prospects self-book open calendar slots on any property page.
- **Empower Tenants Online:** Let residents preview signed lease PDFs in-app, pay invoices, download receipts, and attach photos to maintenance requests.
- **Reply Faster With Live Chat & AI:** Answer visitor and tenant questions immediately with a built-in AI assistant, or toggle AI off anytime for human team takeover.

---

## How Everything Connects

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#EEF3FF', 'primaryTextColor': '#111827', 'primaryBorderColor': '#BFD2FF', 'lineColor': '#64748B', 'secondaryColor': '#F8FAFC', 'tertiaryColor': '#FFFFFF' }}}%%
flowchart LR
    Visitors["Visitors, Teams & Tenants<br/>Web Browser"]
    Web["Website & Portals<br/>Hosted on Vercel"]
    API["Security & Business Rules<br/>Hosted on Render"]
    DB["Database, Auth, Files & Live Chat<br/>Hosted on Supabase"]
    AI["Gemini AI Concierge<br/>Optional Assistant"]

    Visitors -->|Opens site| Web
    Web -->|Verified requests| API
    Visitors <-->|Instant chat updates| DB
    API -->|Reads & saves encrypted records| DB
    API -->|Generates grounded replies| AI
```

---

## Documentation Guide

Browse our docs directly on GitHub or launch the clean editorial docs website locally with MkDocs:

| Guide | Who It Helps Most | Start Reading |
| :--- | :--- | :--- |
| **Documentation Home** | Everyone | [`docs/index.md`](./docs/index.md) |
| **Getting Started & Glossary** | Property managers, stakeholders, new team members | [`docs/01-overview/index.md`](./docs/01-overview/index.md) |
| **How the System Works** | Product leads & software engineers | [`docs/02-architecture/index.md`](./docs/02-architecture/index.md) |
| **Security & Data Protection** | Compliance reviewers, owners, engineers | [`docs/03-database-and-security/index.md`](./docs/03-database-and-security/index.md) |
| **Feature Modules (Frontend)** | Designers, product owners, frontend devs | [`docs/05-frontend-modules/index.md`](./docs/05-frontend-modules/index.md) |
| **API Reference** | Backend & integration developers | [`docs/04-api-reference/index.md`](./docs/04-api-reference/index.md) |
| **Setup & Hosting** | DevOps & developers deploying the app | [`docs/06-development-and-deployment/index.md`](./docs/06-development-and-deployment/index.md) |

---

<details>
<summary><strong>For Developers: Monorepo Layout, Quick Start & Verification Commands</strong></summary>

### Workspace Structure

```text
REAL-ESTATE AIO SYSTEM/
├── apps/
│   ├── api/                      # @real-estate/api — Express REST backend, AES-256-GCM crypto, mailer, jobs & seed.ts
│   └── web/                      # @real-estate/web — React 19 + Vite + Tailwind + Framer Motion SPA
├── packages/
│   └── shared/                   # @real-estate/shared — Shared TypeScript enums & Zod DTO schemas
├── supabase/
│   ├── migrations/               # 001_initial_schema.sql .. 005 + 002_automation_and_docs.sql
│   └── seed.sql                  # Baseline SQL reference
├── docs/                         # Editorial Markdown documentation + custom Material CSS/overrides
├── render.yaml                   # Render blueprint for @real-estate/api
└── mkdocs.yml                    # Documentation site configuration
```

### Quick Local Setup (`Node.js >= 20`)

```bash
npm install
npm run build:shared
npm run seed --workspace=@real-estate/api
npm run dev
```

- Copy `apps/api/.env.example` → `apps/api/.env` and `apps/web/.env.example` → `apps/web/.env` with your Supabase credentials before seeding or starting.
- `npm run seed --workspace=@real-estate/api` safely upserts demo records **without wiping Supabase Storage or existing property image URLs** and provisions the local/staging test owner account (`admin@gmail.com` / `password`).
- Preview documentation site locally: `mkdocs serve`.
- Never commit real API keys, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, or `FIELD_ENCRYPTION_KEY` values to git or Markdown files.

</details>
