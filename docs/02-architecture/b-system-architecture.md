# System Architecture

Real Estate AIO separates concerns cleanly between browser presentation (`apps/web`), trusted server enforcement (`apps/api`), and managed persistence/realtime infrastructure (Supabase).

---

## 🏛️ High-Level Architecture

```mermaid
flowchart TD
    subgraph Client["Frontend SPA (apps/web — Vercel)"]
        PublicUI["Public Showcase & Catalogue<br/>(/, /properties, /properties/:slug)"]
        DashUI["Owner & Team Dashboard<br/>(/dashboard/*)"]
        PortalUI["Tenant Portal<br/>(/portal/*)"]
        ChatUI["FloatingChatWidget & useRealtimeChat"]
    end

    subgraph API["REST API & Security Layer (apps/api — Render)"]
        Middleware["Helmet · CORS · Trust Proxy<br/>Sanitize · Rate Limiters<br/>JWT Auth & RBAC"]
        Controllers["Controllers & Zod Validation"]
        Services["Business Services<br/>Correlation · Crypto · Signed URLs"]
        Providers["Swappable Providers<br/>PrototypePaymentProvider · GeminiAiProvider"]
        Repos["Repositories"]
    end

    subgraph Data["Supabase Managed Platform"]
        Auth["Supabase Auth<br/>JWT & User Store"]
        DB["PostgreSQL + RLS<br/>12 Core Tables"]
        Storage["Supabase Storage<br/>5 Public & Private Buckets"]
        Realtime["Supabase Realtime<br/>conversations · chat_messages"]
    end

    Gemini["Google Gemini API<br/>(gemini-2.5-flash)"]

    PublicUI & DashUI & PortalUI -->|HTTPS JSON + Bearer JWT| Middleware
    Middleware --> Controllers --> Services --> Repos --> DB
    Services --> Providers
    Services -->|Signed URL Creation| Storage
    Providers -->|HTTPS POST generateContent| Gemini
    ChatUI <-->|WebSocket Subscriptions| Realtime
    Client -->|Sign In / Session Refresh| Auth
    Middleware -->|Verify Token| Auth
```

---

## 🧱 Backend Layered Architecture (`apps/api/src/`)

Every API domain module under `apps/api/src/modules/` follows a strict four-layer pipeline:

1. **Routes (`*.routes.ts`):** Applies `authenticate` / `optionalAuth`, `requireRoles(...)`, and specialized rate limiters (`publicInquiryRateLimiter`, `chatRateLimiter`, `authSensitiveRateLimiter`).
2. **Controllers (`*.controller.ts`):** Parses query/body payloads using `@real-estate/shared` Zod schemas and formats HTTP responses (`{ success: true, ... }`).
3. **Services (`*.service.ts`):** Enforces multi-tenant invariants, performs `encryptField` / `decryptField` operations via `src/lib/crypto.ts`, validates storage ownership (`assertOrgScopedStoragePath`), and coordinates cross-entity updates (such as Lease ↔ Unit ↔ Client correlation).
4. **Repositories (`*.repository.ts`):** Executes parameterized Supabase PostgREST queries scoped by `organization_id` using either a user-JWT-scoped client (`createSupabaseUserClient`) or `supabaseAdmin` when elevated admin/storage operations are required.

---

## 🔒 Secret Boundary Principle

| Secret / Credential | Lives Only In | Never Exposed To |
| :--- | :--- | :--- |
| `SUPABASE_SERVICE_ROLE_KEY` | `apps/api/.env` / Render | `apps/web` / Browser |
| `FIELD_ENCRYPTION_KEY` & `FIELD_ENCRYPTION_PREVIOUS_KEY` | `apps/api/.env` / Render | `apps/web` / Browser / SQL views |
| `GEMINI_API_KEY` | `apps/api/.env` / Render | `apps/web` / Browser |
| `VITE_SUPABASE_ANON_KEY` | `apps/web/.env` / Vercel | N/A (safe public anon key gated by RLS) |

---

[⬅️ Monorepo Structure](./a-monorepo-structure.md) | [Next ➡️ Core Data Flows](./c-data-flows.md)
