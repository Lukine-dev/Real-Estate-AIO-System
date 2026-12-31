# Payments, Maintenance, Profiles, Chat & Storage API

<p class="aio-lead">
Handles day-to-day billing, simulated rent checkout, repair ticket tracking, self-service profile & agency settings, AI chat conversations, and expiring passes for private files.
</p>

---

## Module Highlights

- **Safe Payment Testing:** `PrototypePaymentProvider` creates simulated checkout sessions (`proto_*`), lets users confirm success or decline outcomes, marks invoices paid, and generates itemized receipts without processing real money.
- **Self-Service With Guardrails:** Anyone can update their own name, phone, and avatar; only Owners and Managers can update organization settings or invite team members; only Owners can remove team accounts.
- **Expiring File Passes:** Private lease PDFs and repair ticket photos are accessed exclusively through short-lived signed URLs after checking company ownership.

---

<details markdown="1" open>
<summary><strong>For Developers: Endpoints Across Payments, Maintenance, Profiles, Chat & Storage</strong></summary>

### Invoices & Payments (`/api/payments`)

| Method | Endpoint | Allowed Roles | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/payments/invoices` | Authenticated in org | Lists invoices (tenants see only own) |
| `POST` | `/api/payments/invoices` | `owner`, `manager` | Creates invoice |
| `PATCH` | `/api/payments/invoices/:id` | `owner`, `manager` | Updates status (`open`, `overdue`, `void`, etc.) |
| `DELETE` | `/api/payments/invoices/:id` | `owner`, `manager` | Deletes invoice |
| `GET` | `/api/payments` | Authenticated in org | Lists payment history |
| `POST` | `/api/payments/checkout` | Authenticated in org | Starts `PrototypePaymentProvider` session (`prototype_card`, `prototype_bank_transfer`, `prototype_wallet`) |
| `POST` | `/api/payments/confirm` | Authenticated in org | Confirms `succeeded` or `failed` simulation and marks invoice paid on success |
| `GET` | `/api/payments/:paymentId/receipt` | Authenticated in org | Generates `PaymentReceiptDto` (`RCPT-YYYY-XXXXXX`) |

### Maintenance (`/api/maintenance`)

| Method | Endpoint | Allowed Roles | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/maintenance` | Authenticated in org | Lists repair tickets (scoped cleanly for tenants vs. staff) |
| `POST` | `/api/maintenance` | Authenticated in org | Submits ticket with private `maintenance-attachments` paths |
| `PATCH` | `/api/maintenance/:id` | `owner`, `manager`, `agent` | Triages priority/status and assigns team members |
| `DELETE` | `/api/maintenance/:id` | `owner`, `manager` | Deletes ticket |

### Profiles, Settings & Team (`/api/profiles`)

| Method | Endpoint | Allowed Roles | Notes |
| :--- | :--- | :--- | :--- |
| `GET` / `PATCH` | `/api/profiles/me` | Authenticated | Reads/updates own profile (encrypts/decrypts `phone`) |
| `GET` / `PATCH` | `/api/profiles/organization` | Read: All org · Write: `owner`, `manager` | Org branding, encrypted `contact_phone`, logo, currency, JSONB `settings` |
| `GET` | `/api/profiles/team` | `owner`, `manager`, `agent` | Lists org team members |
| `POST` / `PATCH` | `/api/profiles/team/invite` · `/:userId` | `owner`, `manager` | `authSensitiveRateLimiter` — invites or adjusts role/status |
| `DELETE` | `/api/profiles/team/:userId` | **`owner` only** | `authSensitiveRateLimiter` — deletes member account |

### Chat & AI (`/api/chat`)

| Method | Endpoint | Auth & Limiter | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/chat/conversations` | `authenticate` | Lists conversations for org or tenant |
| `POST` | `/api/chat/conversations` | `optionalAuth` + `chatRateLimiter` | Starts `public_inquiry` (returns `visitor_token`) or `tenant_support` |
| `GET` | `/api/chat/conversations/:id/messages` | `optionalAuth` | Returns message history (guests pass `?visitor_token=...`) |
| `POST` | `/api/chat/conversations/:id/messages` | `optionalAuth` + `chatRateLimiter` | Saves message and generates `GeminiAiProvider` reply when `ai_enabled` is `true` |
| `PATCH` | `/api/chat/conversations/:id/ai-toggle` | `owner`, `manager`, `agent` | Switches AI on/off for human takeover |

### Signed Storage URLs (`/api/storage`)

| Method | Endpoint | Allowed Roles | Target Buckets |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/storage/signed-read-url` | Authenticated in org | Private `lease-docs`, `maintenance-attachments` |
| `POST` | `/api/storage/signed-upload-url` | Authenticated in org | Private `lease-docs`, `maintenance-attachments` |
| `POST` | `/api/storage/property-image-upload-url` | `owner`, `manager`, `agent` | Public `property-images` |

### Automation, Tasks, Documents, Vendors, Scheduling, Reports & Notifications

| Module Base | Key Endpoints | Auth / Role Rules | Highlights |
| :--- | :--- | :--- | :--- |
| **`/api/sequences`** | `GET/POST/PATCH/DELETE /`, `GET/POST/PATCH /enrollments`, `GET /messages` | Staff read · Admin (`owner`, `manager`) write sequences | Multi-step drip sequences with `{{tokens}}` & outbound message logs |
| **`/api/jobs/run-automations`** | `POST /` | `x-cron-secret: <CRON_SECRET>` header or Admin JWT | Processes due drips, 24h tasks/viewings, `60/30/14`d lease alerts & KPI snapshots |
| **`/api/tasks`** | `GET/POST/PATCH/DELETE /`, `GET/PUT /templates` | Staff tasks · Admin stage templates | Auto-generated milestone checklists linked to leases/properties |
| **`/api/documents`** | `GET/POST/PATCH/DELETE /`, `GET /templates`, `POST /render-template`, `POST /:id/sign` | Staff studio + Tenant read own signed/sent docs | Merges live CRM tokens & saves PNG signatures to `lease-docs` |
| **`/api/vendors`** | `GET/POST/PATCH/DELETE /` | Staff (`owner`/`manager` delete) | Encrypts/decrypts vendor `email` & `phone`; auto-logs repair expenses on resolve |
| **`/api/appointments`** | `GET /slots`, `POST /public`, `GET/PUT /availability`, `GET/POST/PATCH/DELETE /` | Public slots & self-booking · Staff calendar | Live slot conflict prevention & confirmation logging |
| **`/api/expenses` & `/api/reports`** | `GET/POST/PATCH/DELETE /expenses`, `GET /reports/summary`, `POST /reports/snapshots`, `GET /reports/export` | Staff read · Admin snapshots | Live NOI, occupancy, conversion rate & CSV accounting export |
| **`/api/notifications`** | `GET /`, `PATCH /:id/read`, `POST /read-all` | Authenticated user | Unread counts & deep links (`link_path`) for header bell |
| **`/api/payments/record`** | `POST /record` | `owner`, `manager` | Records bank transfer/cash/check settlements directly in `payments` |

</details>

---

[← Clients, Inquiries & Leases API](./c-clients-inquiries-and-leases-api.md) · [Next: Setup & Hosting →](../06-development-and-deployment/index.md)
