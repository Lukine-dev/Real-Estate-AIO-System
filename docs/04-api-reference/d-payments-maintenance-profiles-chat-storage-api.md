# Payments, Maintenance, Profiles, Chat & Storage API

This reference covers operational, self-service, and real-time routes across the remaining 5 backend modules.

---

## 💳 Invoices & Prototype Payments (`/api/payments`)

| Method | Path | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/payments/invoices` | Authenticated in org | Lists invoices (scoped to own tenant invoices for `tenant` role) |
| `POST` | `/api/payments/invoices` | **`owner`, `manager`** | Creates a new invoice (`draft`, `open`, etc.) |
| `PATCH` | `/api/payments/invoices/:id` | **`owner`, `manager`** | Updates invoice status (e.g., mark `void` or `overdue`) |
| `DELETE` | `/api/payments/invoices/:id` | **`owner`, `manager`** | Deletes a non-settled invoice |
| `GET` | `/api/payments` | Authenticated in org | Lists payment transactions |
| `POST` | `/api/payments/checkout` | Authenticated in org | Initiates a `PrototypePaymentProvider` checkout session (`prototype_card`, `prototype_bank_transfer`, `prototype_wallet`) |
| `POST` | `/api/payments/confirm` | Authenticated in org | Confirms `succeeded` or simulated `failed` payment outcome and marks paid invoices automatically |
| `GET` | `/api/payments/:paymentId/receipt` | Authenticated in org | Returns structured `PaymentReceiptDto` (`RCPT-YYYY-XXXXXX`) for succeeded payments |

---

## 🛠️ Maintenance Tickets (`/api/maintenance`)

| Method | Path | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/maintenance` | Authenticated in org | Lists maintenance tickets (tenants see own tickets; staff sees all org tickets) |
| `POST` | `/api/maintenance` | Authenticated in org | Creates a maintenance ticket with optional private `maintenance-attachments` paths |
| `PATCH` | `/api/maintenance/:id` | **`owner`, `manager`, `agent`** | Triages priority/status (`open`, `in_progress`, `resolved`, `closed`) and assigns staff |
| `DELETE` | `/api/maintenance/:id` | **`owner`, `manager`** | Deletes a maintenance ticket |

---

## 👤 Profiles, Organization Settings & Team (`/api/profiles`)

| Method | Path | Allowed Roles | Rate Limiter / Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/profiles/me` | Authenticated | Returns caller profile (decrypts `phone`) |
| `PATCH` | `/api/profiles/me` | Authenticated | Self-service update (`full_name`, encrypted `phone`, `avatar_url`, notification prefs); system fields protected |
| `GET` | `/api/profiles/organization` | Authenticated | Returns caller organization (decrypts `contact_phone`) |
| `PATCH` | `/api/profiles/organization` | **`owner`, `manager`** | Self-service org update (business name, `contact_phone`, logo, currency, `settings` JSONB) |
| `GET` | `/api/profiles/team` | `owner`, `manager`, `agent` | Lists org team members with decrypted `phone` |
| `POST` | `/api/profiles/team/invite` | **`owner`, `manager`** | `authSensitiveRateLimiter` (30 / 15m) — creates/invites a new staff or tenant member |
| `PATCH` | `/api/profiles/team/:userId` | **`owner`, `manager`** | `authSensitiveRateLimiter` — updates member `role` or `is_active` |
| `DELETE` | `/api/profiles/team/:userId` | **`owner` only** | `authSensitiveRateLimiter` — removes a team member account |

---

## 💬 Chat & AI Concierge (`/api/chat`)

| Method | Path | Auth & Rate Limit | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/chat/conversations` | `authenticate` | Lists organization or tenant conversations |
| `POST` | `/api/chat/conversations` | `optionalAuth` + `chatRateLimiter` (60 / 15m) | Opens a `public_inquiry` (returns `visitor_token`) or authenticated `tenant_support` thread |
| `GET` | `/api/chat/conversations/:id/messages` | `optionalAuth` | Fetches history (guests supply `?visitor_token=...`) |
| `POST` | `/api/chat/conversations/:id/messages` | `optionalAuth` + `chatRateLimiter` | Appends user message and invokes `GeminiAiProvider` when `ai_enabled` is `true` |
| `PATCH` | `/api/chat/conversations/:id/ai-toggle` | `authenticate` (`owner`, `manager`, `agent`) | Toggles `ai_enabled` on/off for human staff takeover |

---

## ☁️ Storage Signed URLs (`/api/storage`)

All endpoints require `authenticate` and verify `req.auth.organizationId` path ownership:

| Method | Path | Allowed Roles | Target Buckets |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/storage/signed-read-url` | Authenticated in org | Private `lease-docs`, `maintenance-attachments` |
| `POST` | `/api/storage/signed-upload-url` | Authenticated in org | Private `lease-docs`, `maintenance-attachments` |
| `POST` | `/api/storage/property-image-upload-url` | **`owner`, `manager`, `agent`** | Public `property-images` (`10 MB` limit) |

---

[⬅️ Clients, Inquiries & Leases API](./c-clients-inquiries-and-leases-api.md) | [Next ➡️ 05 — Frontend Modules](../05-frontend-modules/index.md)
