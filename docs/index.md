# Welcome to Real Estate AIO

<p class="aio-lead">
Whether you are managing properties, welcoming tenants, or deploying the codebase, this guide walks you through everything Real Estate AIO can do—explained clearly first, with technical specifications neatly tucked away for developers.
</p>

<div class="aio-actions">
  <a class="aio-btn aio-btn--primary" href="01-overview/a-platform-features/">Explore Platform Features</a>
  <a class="aio-btn aio-btn--secondary" href="06-development-and-deployment/a-local-development/">Developer Quick Start</a>
</div>

---

## Start here

Real Estate AIO combines a public listing showcase, an internal management dashboard, a self-service tenant portal, and an AI-assisted chat concierge into one connected system. Pick where you would like to begin:

<div class="aio-link-list">
  <a class="aio-link-row" href="01-overview/a-platform-features/">
    <div>
      <span class="aio-link-row__title">What Real Estate AIO Does</span>
      <span class="aio-link-row__desc">A plain-English tour of public listings, property & unit management, CRM, payments, and live chat.</span>
    </div>
    <span class="aio-link-row__arrow">↗</span>
  </a>
  <a class="aio-link-row" href="01-overview/b-roles-and-personas/">
    <div>
      <span class="aio-link-row__title">Who Uses the Platform (Roles)</span>
      <span class="aio-link-row__desc">See what Owners, Managers, Agents, Tenants, and public visitors can view and do.</span>
    </div>
    <span class="aio-link-row__arrow">↗</span>
  </a>
  <a class="aio-link-row" href="01-overview/c-glossary/">
    <div>
      <span class="aio-link-row__title">Plain-English Glossary</span>
      <span class="aio-link-row__desc">Quick definitions of technical terms like encryption, API, workspace, and signed URLs.</span>
    </div>
    <span class="aio-link-row__arrow">↗</span>
  </a>
  <a class="aio-link-row" href="06-development-and-deployment/a-local-development/">
    <div>
      <span class="aio-link-row__title">Local Quick Start</span>
      <span class="aio-link-row__desc">Step-by-step setup to install packages, load sample properties, and launch the app on your machine.</span>
    </div>
    <span class="aio-link-row__arrow">↗</span>
  </a>
</div>

---

## Categories

<div class="aio-card-grid">
  <a class="aio-card" href="01-overview/">
    <span class="aio-card__icon">🏠</span>
    <span class="aio-card__title">Getting Started</span>
    <span class="aio-card__desc">Understand core capabilities, user permissions, and everyday terminology without reading code.</span>
  </a>
  <a class="aio-card" href="02-architecture/">
    <span class="aio-card__icon">🧭</span>
    <span class="aio-card__title">How the System Works</span>
    <span class="aio-card__desc">Visual diagrams showing how the website, backend rules engine, database, and AI chat work together.</span>
  </a>
  <a class="aio-card" href="03-database-and-security/">
    <span class="aio-card__icon">🔒</span>
    <span class="aio-card__title">Security & Data Protection</span>
    <span class="aio-card__desc">How tenant separation, private document locks, and personal data encryption keep portfolios safe.</span>
  </a>
  <a class="aio-card" href="05-frontend-modules/">
    <span class="aio-card__icon">✨</span>
    <span class="aio-card__title">Screens & User Guides</span>
    <span class="aio-card__desc">Explore the interactive welcome hero, unified Property Drawer, Client CRM, and Tenant Portal.</span>
  </a>
  <a class="aio-card" href="04-api-reference/">
    <span class="aio-card__icon">🔌</span>
    <span class="aio-card__title">API Reference (For Developers)</span>
    <span class="aio-card__desc">Complete backend route tables, security checks, rate limits, and JSON error standards.</span>
  </a>
  <a class="aio-card" href="06-development-and-deployment/">
    <span class="aio-card__icon">🚀</span>
    <span class="aio-card__title">Setup & Hosting</span>
    <span class="aio-card__desc">Environment keys, sample data seeding, Vercel & Render deployment, and uptime monitoring.</span>
  </a>
</div>

---

<details markdown="1">
<summary><strong>For Developers: Platform Stack & Summary Specifications</strong></summary>

| Component | Technology Used | Purpose |
| :--- | :--- | :--- |
| **Monorepo** | npm Workspaces (`packages/*`, `apps/*`), Node.js `>=20` | Keeps frontend, backend, and shared rules in sync |
| **Shared Package** | `@real-estate/shared` (TypeScript + Zod) | Single source of truth for validation & data shapes |
| **Frontend App** | `@real-estate/web` (React 19, Vite 7, Tailwind CSS, Framer Motion, TanStack Query v5) | Public showcase, Team Dashboard, and Tenant Portal |
| **Backend API** | `@real-estate/api` (Express 4, Helmet, CORS, `express-rate-limit`) | Auth verification, RBAC rules, AES-256-GCM encryption, AI & payments |
| **Database & Infra** | Supabase (PostgreSQL + RLS, Auth, Storage, Realtime WebSockets) | Multi-tenant persistence, file storage, and live chat updates |
| **Hosting Blueprint** | Vercel (`apps/web`), Render (`render.yaml` for `apps/api`) | Automated builds from GitHub |

</details>
