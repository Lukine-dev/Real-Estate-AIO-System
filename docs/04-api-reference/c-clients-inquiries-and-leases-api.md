# Clients, Inquiries & Leases API

Routers documented on this page: **`/api/clients`**, **`/api/inquiries`**, and **`/api/leases`**.

---

## 👥 CRM Clients (`/api/clients`)

Requires `authenticate`. Encrypts `phone` and `notes` on write and decrypts on authorized read:

| Method | Path | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/clients` | Staff (`owner`, `manager`, `agent`) | Lists CRM clients with search/type filtering and bidirectional `linked_properties` summaries |
| `POST` | `/api/clients` | Staff (`owner`, `manager`, `agent`) | Creates a new CRM client (`lead`, `prospect`, `tenant`, `buyer`) |
| `POST` | `/api/clients/quick-assign` | Staff (`owner`, `manager`, `agent`) | Links a client to a property/unit by creating a lease record, validating conflicts, and syncing unit/client statuses |
| `GET` | `/api/clients/:id` | Staff (`owner`, `manager`, `agent`) | Returns full client profile with decrypted PII and linked property/lease cards |
| `PATCH` | `/api/clients/:id` | Staff (`owner`, `manager`, `agent`) | Updates client details or classification |
| `DELETE` | `/api/clients/:id` | **`owner`, `manager`** | Removes a client record (blocked if active leases depend on it) |

---

## 📩 Viewing Inquiries (`/api/inquiries`)

Mounted in `apps/api/src/modules/clients/clients.routes.ts` for authenticated staff management:

| Method | Path | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/inquiries` | Staff | Lists organization inquiries with decrypted `phone` and `message` |
| `PATCH` | `/api/inquiries/:id` | Staff | Updates pipeline `status` (`new`, `contacted`, `scheduled`, `closed`) or assigns an agent |
| `POST` | `/api/inquiries/:id/convert` | Staff | One-click conversion from viewing inquiry to a CRM `clients` record |
| `DELETE` | `/api/inquiries/:id` | **`owner`, `manager`** | Deletes an inquiry record |

---

## 📜 Leases (`/api/leases`)

Requires `authenticate`. Private `document_path` values are validated via `assertOrgScopedStoragePath(input.document_path, auth.organizationId)`:

| Method | Path | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/leases` | Authenticated in org | Lists leases (`tenant` role is filtered strictly to `tenant_user_id === auth.userId`; staff sees full org) |
| `POST` | `/api/leases` | Staff (`owner`, `manager`) | Creates a lease, rejects conflicting active leases on occupied units, recomputes unit status (`occupied`/`reserved`), and syncs `client_type` |
| `PATCH` | `/api/leases/:id` | Staff (`owner`, `manager`) | Updates dates, terms, private `document_path`, or status (terminating/expiring last active lease frees unit back to `vacant`) |
| `DELETE` | `/api/leases/:id` | **`owner`, `manager`** | Removes a lease and recomputes affected unit status |

---

[⬅️ Properties & Units API](./b-properties-and-units-api.md) | [Next ➡️ Payments, Maintenance, Profiles, Chat & Storage API](./d-payments-maintenance-profiles-chat-storage-api.md)
