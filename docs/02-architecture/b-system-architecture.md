# System Architecture

<p class="aio-lead">
Real Estate AIO separates what happens in a user's browser from where sensitive rules and secret keys live—ensuring fast page loads alongside strict security.
</p>

---

## Visual Overview

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#EEF3FF', 'primaryTextColor': '#111827', 'primaryBorderColor': '#BFD2FF', 'lineColor': '#64748B', 'secondaryColor': '#F8FAFC', 'tertiaryColor': '#FFFFFF' }}}%%
flowchart TD
    subgraph Client["1. What Users See (Web Browser — Vercel)"]
        PublicUI["Public Showcase & Listings<br/>/, /properties"]
        DashUI["Owner & Team Dashboard<br/>/dashboard/*"]
        PortalUI["Tenant Portal<br/>/portal/*"]
        ChatUI["Live Chat Widget"]
    end

    subgraph API["2. Security & Business Rules (Backend Server — Render)"]
        Middleware["Rate Limits · Sign-In Check · Role Check"]
        Services["Business Rules · PII Encryption · Secure File Links"]
        Providers["Payment Simulator & Gemini AI Assistant"]
    end

    subgraph Data["3. Cloud Storage & Data (Supabase)"]
        Auth["User Accounts & Passwords"]
        DB["Database + Tenant Locks"]
        Storage["Photos & Private Contract Files"]
        Realtime["Instant Message Broadcasts"]
    end

    Gemini["Google Gemini AI Service"]

    PublicUI & DashUI & PortalUI -->|Verified requests| Middleware
    Middleware --> Services --> DB
    Services --> Providers
    Services -->|Temporary file passes| Storage
    Providers -->|Context-aware prompt| Gemini
    ChatUI <-->|Live WebSocket messages| Realtime
    Client -->|Sign in| Auth
    Middleware -->|Verify session| Auth
```

---

## How the Layers Stay Organized

1. **Browser Screens (`apps/web`):** Show pages, forms, and live updates. They never hold private AI keys or database master passwords.
2. **Backend Checkpoint (`apps/api`):** Every important action passes through clean checkpoints: sanitize input → confirm who is calling → verify their role → encrypt private info → update related records together.
3. **Cloud Platform (`Supabase`):** Stores structured data, handles secure sign-ins, saves uploaded photos/PDFs, and broadcasts new chat messages instantly.

---

## Keeping Secrets Out of the Browser

| Secret or Credential | Where It Stays Safely | Never Sent To |
| :--- | :--- | :--- |
| **Database Master Key** (`SUPABASE_SERVICE_ROLE_KEY`) | Backend Server (`apps/api`) only | User's browser |
| **Personal Data Encryption Key** (`FIELD_ENCRYPTION_KEY`) | Backend Server (`apps/api`) only | User's browser or public pages |
| **Google AI Key** (`GEMINI_API_KEY`) | Backend Server (`apps/api`) only | User's browser |
| **Public App Identifier** (`VITE_SUPABASE_ANON_KEY`) | Browser app (`apps/web`) | Protected automatically by database RLS locks |

---

<details markdown="1">
<summary><strong>For Developers: Four-Layer Backend Pattern (apps/api/src/modules/)</strong></summary>

Every backend feature module (`properties`, `clients`, `leases`, `maintenance`, `payments`, `profiles`, `chat`) follows the same separation of concerns:

1. **Routes (`*.routes.ts`):** Attaches `authenticate` / `optionalAuth`, `requireRoles(...)`, and rate limiters (`apiRateLimiter`, `publicInquiryRateLimiter`, `chatRateLimiter`, `authSensitiveRateLimiter`).
2. **Controllers (`*.controller.ts`):** Validates params, queries, and payloads with `@real-estate/shared` Zod schemas and returns consistent HTTP responses.
3. **Services (`*.service.ts`):** Enforces multi-tenant invariants, calls `encryptField` / `decryptField` (`src/lib/crypto.ts`), validates storage path ownership (`assertOrgScopedStoragePath`), and coordinates cross-table updates.
4. **Repositories (`*.repository.ts`):** Executes parameterized Supabase PostgREST queries scoped by `organization_id` via `createSupabaseUserClient(token)` or `supabaseAdmin` when elevated operations are authorized.

</details>

---

[← Project Workspace Layout](./a-monorepo-structure.md) · [Next: Everyday Workflows & Data Flows →](c-data-flows.md)
