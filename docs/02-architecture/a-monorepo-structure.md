# Monorepo Structure

The repository root `package.json` configures npm workspaces (`packages/*` and `apps/*`) and requires **Node.js `>=20.0.0`** with **TypeScript `^5.8.2`**.

---

## 📦 Workspace Packages

| Package | Path | Role & Key Dependencies |
| :--- | :--- | :--- |
| **`@real-estate/shared`** | `packages/shared` | Single source of truth for domain enums (`enums.ts`) and Zod DTO/query/mutation schemas (`schemas/`). Compiled first via `build:shared`. |
| **`@real-estate/api`** | `apps/api` | Express 4 + TypeScript backend (`helmet`, `cors`, `express-rate-limit`, `zod`, `@supabase/supabase-js`, `dotenv`), plus `scripts/seed.ts`. |
| **`@real-estate/web`** | `apps/web` | React 19 + Vite 7 + Tailwind CSS + Framer Motion + React Router v7 + TanStack Query v5 + React Hook Form + Zod + Radix UI Tooltip. |

---

## 🗂️ Root & Workspace Scripts

Defined in the root `package.json`:

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `build:shared` | `npm run build --workspace=@real-estate/shared` | Compiles shared DTOs and Zod schemas so API and Web can import `@real-estate/shared` |
| `dev:api` | `npm run dev --workspace=@real-estate/api` | Runs Express API in watch mode (`tsx watch src/index.ts`) |
| `dev:web` | `npm run dev --workspace=@real-estate/web` | Starts Vite development server |
| `dev` | `npm run build:shared && concurrently ...` | Builds shared package first, then runs `dev:api` and `dev:web` together |
| `build` | Builds `shared` → `api` → `web` | Full production compilation pipeline (`tsc` + `vite build`) |
| `typecheck` | Typechecks `shared`, `api`, and `web` | Strict `--noEmit` verification across every package |

Additional API workspace script (`apps/api/package.json`):

- `npm run seed --workspace=@real-estate/api` (`tsx scripts/seed.ts`) — Runs the idempotent, encryption-aware Supabase demo data seeder.

---

## 📁 Shared Package Layout (`packages/shared/src/`)

```text
packages/shared/src/
├── index.ts                # Re-exports enums and all schema modules
├── enums.ts                # USER_ROLES, PROPERTY_TYPES, PROPERTY_STATUSES, UNIT_STATUSES, ...
└── schemas/
    ├── common.ts           # Pagination, error/success envelopes, shared primitives
    ├── properties.ts       # Property, Unit, and Viewing Inquiry schemas & DTOs
    ├── clients.ts          # CRM Client and Quick-Assign schemas & DTOs
    ├── profiles.ts         # Organization settings, self profile, and team invite schemas
    ├── payments.ts         # Lease/Invoice/Payment schemas & prototype checkout DTOs
    └── chat.ts             # Conversation, chat message, and AI toggle schemas
```

---

[⬅️ Section Index](./index.md) | [Next ➡️ System Architecture](./b-system-architecture.md)
