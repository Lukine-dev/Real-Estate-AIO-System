# EstateOS — Multi-Tenant Real Estate Portfolio & Management Platform

A scalable, multi-tenant TypeScript monorepo (`npm` workspaces) powered by **React + Vite + Tailwind + shadcn/ui**, **Node.js + Express**, and **Supabase** (PostgreSQL + RLS, Auth, Storage, and Realtime WebSockets).

## Architecture Overview

- **`packages/shared` (`@real-estate/shared`)**: Shared enums, Zod validation schemas, and TypeScript DTOs for properties, clients/leases/maintenance, profiles/organizations, payments, and chat.
- **`apps/api` (`@real-estate/api`)**: Layered Express API (`routes → controllers → services → repositories`) with Helmet, CORS, Supabase JWT verification, RBAC (`owner`, `manager`, `agent`, `tenant`), signed private storage URL helpers, `PrototypePaymentProvider`, and `GeminiAiProvider`.
- **`apps/web` (`@real-estate/web`)**: React + Vite + TanStack Query + React Hook Form + Zod frontend with Public Catalogue (`/`), Team Dashboard (`/dashboard`), Tenant Portal (`/portal`), self-service profile/organization settings, prototype checkout simulator, and Supabase Realtime chat widget.
- **`supabase/migrations/`**:
  1. `001_initial_schema.sql` — Multi-tenant core tables, indexes, `profiles` restricted-field trigger, and RLS policies.
  2. `002_storage_buckets.sql` — Public (`org-logos`, `avatars`) and private (`lease-docs`, `maintenance-attachments`) Storage buckets with path-based RLS.
  3. `003_chat_and_ai.sql` — `conversations` and `chat_messages` tables, RLS policies, and `supabase_realtime` publication.

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Apply Supabase migrations**
   Run `001_initial_schema.sql`, `002_storage_buckets.sql`, and `003_chat_and_ai.sql` against your Supabase project (via Supabase CLI `supabase db push` or the SQL Editor in order).

3. **Configure environment variables**
   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env
   ```
   > **Security rule:** Never place `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` in `apps/web/.env`.

4. **Run in development**
   ```bash
   npm run dev
   ```
   - Web app: `http://localhost:5173`
   - API server: `http://localhost:4000/api/health`

5. **Typecheck & production build**
   ```bash
   npm run typecheck
   npm run build
   ```
