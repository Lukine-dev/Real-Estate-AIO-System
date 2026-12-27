# Project Workspace Layout

<p class="aio-lead">
Instead of scattering website code, backend server code, and validation rules across separate repositories, Real Estate AIO organizes everything inside one shared folder structure (called a <em>monorepo</em>).
</p>

<div class="aio-summary-box">
  <strong>The key benefit:</strong> Whenever a property field or status changes—such as adding a new unit status—both the website screens and the backend server adopt the exact same rule immediately, preventing mismatches.
</div>

---

## The Three Building Blocks

| Building Block | Everyday Role | Who Touches It |
| :--- | :--- | :--- |
| **1. The Website (`apps/web`)** | Everything visitors, staff, and tenants see and click—from the public listing gallery to the dashboard and tenant portal. | Visitors, Tenants, Staff, Frontend Devs |
| **2. The Backend Server (`apps/api`)** | The invisible checkpoint that verifies sign-ins, encrypts private data, enforces permissions, and talks to AI and storage safely. | Protected server runtime only |
| **3. The Shared Rulebook (`packages/shared`)** | One shared dictionary of allowed statuses (`Vacant`, `Occupied`, `Published`) and form validation rules used by both sides. | Shared by `apps/web` and `apps/api` |

Alongside those three folders, the **`supabase/`** directory holds the numbered database blueprints (`migrations/`) that build tables, file buckets, and database padlocks cleanly.

---

<details markdown="1">
<summary><strong>For Developers: Workspace Packages, Build Scripts & Directory Tree</strong></summary>

Root `package.json` configures **npm workspaces** (`packages/*`, `apps/*`) targeting **Node.js `>=20.0.0`** and **TypeScript `^5.8.2`**.

### Workspace Packages

| Package Name | Path | Core Stack |
| :--- | :--- | :--- |
| `@real-estate/shared` | `packages/shared` | Shared enums (`enums.ts`) & Zod schemas (`schemas/*.ts`) |
| `@real-estate/api` | `apps/api` | Express 4, Zod, Helmet, CORS, `express-rate-limit`, `@supabase/supabase-js`, `tsx` |
| `@real-estate/web` | `apps/web` | React 19, Vite 7, Tailwind CSS, Framer Motion, React Router v7, TanStack Query v5, React Hook Form + Zod |

### Workspace Commands

| Command | Purpose |
| :--- | :--- |
| `npm run build:shared` | Compiles `@real-estate/shared` first so API and Web resolve updated types |
| `npm run dev` | Builds shared package, then runs `dev:api` (`:4000`) and `dev:web` (`:5173`) concurrently |
| `npm run build` | Compiles `shared` → `api` → `web` for production |
| `npm run typecheck` | Runs `tsc --noEmit` across all three workspaces |
| `npm run seed --workspace=@real-estate/api` | Seeds idempotent demo data with encrypted PII fields (`apps/api/scripts/seed.ts`) |

### Shared Schemas Folder (`packages/shared/src/`)

```text
packages/shared/src/
├── index.ts                # Re-exports enums and schemas
├── enums.ts                # USER_ROLES, PROPERTY_TYPES, PROPERTY_STATUSES, UNIT_STATUSES, ...
└── schemas/
    ├── common.ts           # Pagination and standard response helpers
    ├── properties.ts       # Property, Unit, and Viewing Inquiry schemas
    ├── clients.ts          # CRM Client and Quick-Assign schemas
    ├── profiles.ts         # Organization settings, self profile, and team invite schemas
    ├── payments.ts         # Lease, Invoice, and Prototype Payment schemas
    └── chat.ts             # Conversation, chat message, and AI toggle schemas
```

</details>

---

[← How the System Works](./index.md) · [Next: System Architecture →](b-system-architecture.md)
