# Clients, Inquiries & Leases API

<p class="aio-lead">
Keeps customer contacts, incoming viewing leads, and formal lease contracts tightly coordinated—while automatically scrambling private phone numbers and notes at rest.
</p>

---

## Everyday Rules Enforced Here

- **Automatic Encryption & Decryption:** CRM phone numbers, staff notes, and prospect inquiry details are encrypted when saved and decrypted only for authorized team members.
- **No Double-Booked Units:** Activating a lease checks if the chosen unit already has an active tenant and stops conflicts with a clear warning.
- **Automatic Status Sync:** Creating, activating, or ending a lease updates the unit (`Occupied`, `Reserved`, or `Vacant`) and client classification (`Tenant` or `Buyer`) automatically.

---

<details markdown="1" open>
<summary><strong>For Developers: /api/clients, /api/inquiries & /api/leases Endpoints</strong></summary>

### CRM Clients (`/api/clients`)

| Method | Endpoint | Allowed Roles | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/clients` | `owner`, `manager`, `agent` | Lists decrypted clients with bidirectional `linked_properties` summaries |
| `POST` | `/api/clients` | `owner`, `manager`, `agent` | Creates CRM client; encrypts `phone` and `notes` |
| `POST` | `/api/clients/quick-assign` | `owner`, `manager`, `agent` | Creates/links lease (`draft`, `pending_signature`, or `active`) and syncs unit/client statuses |
| `GET` | `/api/clients/:id/messages` | `owner`, `manager`, `agent` | Returns `message_logs` and active `sequence_enrollments` timeline for the client |
| `GET` | `/api/clients/:id` | `owner`, `manager`, `agent` | Returns full decrypted client record + linked residences |
| `PATCH` | `/api/clients/:id` | `owner`, `manager`, `agent` | Updates client record |
| `DELETE` | `/api/clients/:id` | `owner`, `manager` | Deletes client unless linked to active leases |

### Viewing Inquiries & Lead Webhooks (`/api/inquiries`)

| Method | Endpoint | Allowed Roles / Auth | Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/inquiries/public` | Unauthenticated (`publicInquiryRateLimiter`) | Auto-creates/matches CRM client, tags, assigns agent, logs instant reply, and enrolls sequence |
| `POST` | `/api/inquiries/webhook/:source` | Secret header (`x-webhook-secret`) | Ingests external portal/form leads into the identical CRM & sequence pipeline |
| `GET` | `/api/inquiries` | `owner`, `manager`, `agent` | Lists org inquiries with decrypted `phone` and `message` |
| `PATCH` | `/api/inquiries/:id` | `owner`, `manager`, `agent` | Advances pipeline (`new` → `contacted` → `scheduled` → `closed`) or assigns agent |
| `POST` | `/api/inquiries/:id/convert` | `owner`, `manager`, `agent` | Converts inquiry into a CRM `clients` record |
| `DELETE` | `/api/inquiries/:id` | `owner`, `manager` | Deletes inquiry |

### Leases (`/api/leases`)

Validates private `document_path` ownership via `assertOrgScopedStoragePath(input.document_path, auth.organizationId)`:

| Method | Endpoint | Allowed Roles | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/leases` | Authenticated in org | Tenants see only `tenant_user_id === auth.userId`; staff sees full org |
| `POST` | `/api/leases` | `owner`, `manager` | Creates lease, prevents active unit conflicts, recomputes unit status, syncs `client_type` |
| `PATCH` | `/api/leases/:id` | `owner`, `manager` | Updates terms, PDF path, or status; terminating/expiring last active lease frees unit to `vacant` |
| `DELETE` | `/api/leases/:id` | `owner`, `manager` | Deletes lease and recomputes unit availability |

</details>

---

[← Properties & Units API](./b-properties-and-units-api.md) · [Next: Payments, Maintenance, Profiles, Chat & Storage API →](d-payments-maintenance-profiles-chat-storage-api.md)
