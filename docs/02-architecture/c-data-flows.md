# Everyday Workflows & Data Flows

<p class="aio-lead">
See what happens behind the scenes during the platform's three signature moments: assigning a resident to a unit, protecting personal phone numbers, and answering live chat questions.
</p>

---

## 1. Assigning a Lease Keeps Everything in Sync

When a manager assigns a client to an apartment, the system updates **three places at once** so occupancy numbers never drift out of date:

1. Creates the lease contract.
2. Automatically switches the apartment from **Vacant** to **Occupied** (or **Reserved** if saved as a draft) and refuses double-booking if someone already lives there.
3. Updates the client's label to **Tenant** (for rentals) or **Buyer** (for sales) and refreshes every screen immediately.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#EEF3FF', 'primaryTextColor': '#111827', 'primaryBorderColor': '#BFD2FF', 'lineColor': '#64748B', 'secondaryColor': '#F8FAFC', 'tertiaryColor': '#FFFFFF' }}}%%
sequenceDiagram
    actor Staff as Owner / Manager
    participant Web as Dashboard Screen
    participant API as Backend Rules Engine
    participant DB as Database

    Staff->>Web: Assign Client to Unit (Active Lease)
    Web->>API: Submit lease request
    API->>DB: Verify property & unit belong to same company
    API->>DB: Check if unit already has an active lease
    alt Unit is already occupied
        API-->>Web: 409 Conflict — warn before double-booking
    else Unit is available
        API->>DB: Save lease record
        API->>DB: Set Unit = Occupied (or Reserved for Draft)
        API->>DB: Set Client Type = Tenant (or Buyer)
        API-->>Web: Saved cleanly
        Web->>Web: Refresh Properties, Units & Clients views together
    end
```

---

## 2. Locking & Unlocking Private Contact Details

Phone numbers, inquiry messages, and CRM notes are scrambled before they ever touch the database, and are only unlocked when an authorized staff member or account owner asks to see them:

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#EEF3FF', 'primaryTextColor': '#111827', 'primaryBorderColor': '#BFD2FF', 'lineColor': '#64748B', 'secondaryColor': '#F8FAFC', 'tertiaryColor': '#FFFFFF' }}}%%
sequenceDiagram
    actor User as Visitor or Staff
    participant API as Security Checkpoint
    participant Crypto as Encryption Helper
    participant DB as Database

    User->>API: Submits phone number or private note
    API->>Crypto: Scramble with secret key (AES-256-GCM)
    Crypto-->>API: Locked ciphertext (enc:v1:...)
    API->>DB: Stores locked text safely

    Note over User,DB: Later, authorized manager opens CRM
    User->>API: Requests client list (with valid sign-in token)
    API->>API: Checks role & organization ownership
    API->>DB: Reads locked text for that organization
    API->>Crypto: Unlocks readable text using current or previous key
    Crypto-->>User: Displays clean phone number & notes
```

---

## 3. Instant Chat & AI-to-Human Handover

Messages appear live without refreshing the page. By default, the AI assistant replies using real details about the building or tenant lease—until a human staff member steps in:

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#EEF3FF', 'primaryTextColor': '#111827', 'primaryBorderColor': '#BFD2FF', 'lineColor': '#64748B', 'secondaryColor': '#F8FAFC', 'tertiaryColor': '#FFFFFF' }}}%%
sequenceDiagram
    actor User as Visitor or Tenant
    participant Widget as Floating Chat Box
    participant Live as Live Message Channel
    participant API as Chat Service
    participant AI as Gemini AI Assistant

    Widget->>Live: Listen for new messages
    User->>Widget: Types a question
    Widget->>API: Send message (rate-limited for safety)
    API->>Live: Save & broadcast message immediately
    alt AI Concierge is ON
        API->>AI: Send conversation + property/lease context
        AI-->>API: Context-grounded reply (or safe local fallback)
        API->>Live: Save & broadcast AI reply to screen
    else Staff switched AI OFF (Human Takeover)
        API-->>Widget: Saved for team member reply in /dashboard/chat
    end
```

---

<details markdown="1">
<summary><strong>For Developers: Source Files Behind These Workflows</strong></summary>

- **Lease ↔ Unit ↔ Client Synchronization:** `apps/api/src/modules/leases/leases.service.ts` + `apps/api/src/modules/clients/clients.service.ts` (`quickAssign`), paired with `invalidatePortfolioQueries` in `apps/web/src/lib/queryKeys.ts`.
- **Field-Level Encryption:** `apps/api/src/lib/crypto.ts` (`encryptField`, `decryptField`, key rotation via `FIELD_ENCRYPTION_PREVIOUS_KEY`).
- **Realtime Chat & AI Takeover:** `apps/api/src/modules/chat/chat.service.ts` + `gemini-ai.provider.ts`, paired with `apps/web/src/features/chat/useRealtimeChat.ts`.

</details>

---

[← System Architecture](./b-system-architecture.md) · [Next: Security & Data Protection →](../03-database-and-security/index.md)
