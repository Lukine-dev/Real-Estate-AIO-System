# Core Data Flows

This page documents the three critical cross-layer workflows in Real Estate AIO using Mermaid sequence diagrams.

---

## 🔄 1. Lease Assignment & Occupancy Synchronization

Creating, updating, or terminating a lease through `LeasesService` (`apps/api/src/modules/leases/leases.service.ts`) or `POST /api/clients/quick-assign` keeps **Unit status**, **Client classification**, and **TanStack Query UI caches** synchronized automatically:

```mermaid
sequenceDiagram
    actor Staff as Owner / Manager
    participant Web as apps/web (React Query)
    participant API as apps/api (LeasesService)
    participant DB as Supabase PostgreSQL

    Staff->>Web: Assign Client to Property/Unit (status = active)
    Web->>API: POST /api/leases (Bearer JWT)
    API->>DB: Verify property & unit belong to organization_id
    API->>DB: Check no conflicting active lease exists on unit
    alt Unit already has an active lease
        API-->>Web: 409 Conflict (clear warning message)
    else Slot available
        API->>DB: Insert lease record
        API->>DB: Recompute unit status (active -> occupied, draft -> reserved)
        API->>DB: Sync client_type (rent -> tenant, sale -> buyer)
        API-->>Web: 201 Created + lease DTO
        Web->>Web: Invalidate ['properties'], ['properties', id], ['units', id], ['clients']
    end
```

---

## 🔐 2. AES-256-GCM Encryption & Decryption Pipeline

Sensitive PII columns are encrypted before writes and decrypted only after JWT, `is_active`, `organization_id`, and RBAC checks succeed:

```mermaid
sequenceDiagram
    actor User as Authenticated User / Public Visitor
    participant API as Express Route + Auth/RBAC
    participant Crypto as src/lib/crypto.ts
    participant DB as Supabase PostgreSQL

    User->>API: Submit client/inquiry/profile/org phone or notes
    API->>API: Sanitize control chars & validate with Zod
    API->>Crypto: encryptField(plaintext)
    Crypto-->>API: enc:v1:<iv>:<authTag>:<ciphertext>
    API->>DB: Store ciphertext string

    Note over User,DB: Subsequent Authorized Read
    User->>API: GET /api/clients (Bearer JWT)
    API->>API: Verify JWT + Role + org_id
    API->>DB: Fetch rows scoped to organization_id
    DB-->>API: Encrypted row values
    API->>Crypto: decryptField(value) (tries current key, then previous key)
    Crypto-->>API: Plaintext returned in JSON response
```

---

## 🤖 3. Realtime Chat & AI Concierge Flow

Public visitors and authenticated tenants communicate over live Supabase Realtime channels backed by `GeminiAiProvider`:

```mermaid
sequenceDiagram
    actor User as Visitor or Tenant
    participant Widget as FloatingChatWidget
    participant RT as Supabase Realtime
    participant API as apps/api (ChatService)
    participant AI as GeminiAiProvider

    Widget->>RT: Subscribe to conversations & chat_messages
    User->>Widget: Send question
    Widget->>API: POST /api/chat/conversations/:id/messages
    API->>API: Enforce chatRateLimiter (60 req / 15 min)
    API->>RT: Insert user message -> broadcast via supabase_realtime
    alt conversation.ai_enabled == true
        API->>AI: generateReply(history, propertySummary, leaseSummary)
        AI-->>API: Context-aware response (or local fallback)
        API->>RT: Insert AI reply -> broadcast immediately to UI
    else Staff human takeover active (ai_enabled == false)
        API-->>Widget: Stored for staff response in /dashboard/chat
    end
```

---

[⬅️ System Architecture](./b-system-architecture.md) | [Next ➡️ 03 — Database & Security](../03-database-and-security/index.md)
