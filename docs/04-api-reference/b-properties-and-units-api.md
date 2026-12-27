# Properties & Units API

Router base path: **`/api/properties`** (`apps/api/src/modules/properties/properties.routes.ts`).

---

## 🌐 Public Endpoints (Unauthenticated)

| Method | Path | Rate Limiter | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/properties/public` | `apiRateLimiter` | Paginated, searchable, filterable list of `published` listings (`search`, `listing_type`, `property_type`, pagination) |
| `GET` | `/api/properties/public/:slug` | `apiRateLimiter` | Fetches a single `published` property by URL slug with its public units, occupancy counts, and organization summary |
| `POST` | `/api/properties/inquiries` | `publicInquiryRateLimiter` (15 / 15m) | Submits a viewing inquiry; encrypts `phone` and `message` with `FIELD_ENCRYPTION_KEY` before persistence |

---

## 🏢 Authenticated Property Endpoints

All endpoints below require `authenticate`:

| Method | Path | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/properties` | `owner`, `manager`, `agent` (or org-scoped auth) | Lists organization properties with `linked_clients`, `occupied_units`, `total_units`, and `open_inquiries` |
| `GET` | `/api/properties/:id` | Authenticated in org | Returns single unified property payload: `units` (with active `lease` + `client`), `linked_clients`, and server-computed status counts |
| `POST` | `/api/properties` | Staff / Admin (`owner`, `manager`, `agent`) | Creates a property listing with Zod validation and slug uniqueness handling |
| `PATCH` | `/api/properties/:id` | Staff / Admin (`owner`, `manager`, `agent`) | Updates property metadata, pricing, status (`draft`, `published`, `leased`, `sold`, `archived`), or images |
| `DELETE` | `/api/properties/:id` | **`owner`, `manager`** | Deletes a property; returns `409 Conflict` if active leases exist (UI guides user toward Archiving) |

---

## 🚪 Unit Management Endpoints

Mounted under `/api/properties/:id/units` with strict `unit.property_id === propertyId` and `organization_id` checks:

| Method | Path | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/properties/:id/units` | Authenticated in org | Lists all units belonging to the property |
| `POST` | `/api/properties/:id/units` | Staff / Admin | Creates a new unit (`vacant`, `occupied`, `maintenance`, `reserved`) |
| `PATCH` | `/api/properties/:id/units/:unitId` | Staff / Admin | Updates unit number, rent/specs, or status |
| `DELETE` | `/api/properties/:id/units/:unitId` | **`owner`, `manager`** | Deletes a unit unless blocked by an active lease |

---

[⬅️ Auth, Health, Rate Limits & Errors](./a-auth-health-and-errors.md) | [Next ➡️ Clients, Inquiries & Leases API](./c-clients-inquiries-and-leases-api.md)
