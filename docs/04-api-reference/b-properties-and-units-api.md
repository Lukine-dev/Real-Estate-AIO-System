# Properties & Units API

<p class="aio-lead">
Powers both the public listing pages anyone can browse and the private dashboard controls staff use to publish buildings, update pricing, and track apartment availability.
</p>

---

## How Access Splits Between Public & Staff

- **Public Browsing:** Only properties marked **`Published`** ever appear on `/api/properties/public`. Prospects can also submit a viewing request, whose phone number and message are encrypted before storage.
- **Staff Portfolio Management:** Owners, managers, and agents inspect full building summaries (including linked client chips, occupancy counts, and open inquiries), manage sub-units, and archive retired listings safely.

---

<details markdown="1" open>
<summary><strong>For Developers: Endpoints Under /api/properties</strong></summary>

Router: `apps/api/src/modules/properties/properties.routes.ts`

### Public Routes (Unauthenticated)

| Method | Endpoint | Rate Limit | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/properties/public` | `apiRateLimiter` | Paginated, filtered list of `published` listings (`search`, `listing_type`, `property_type`) |
| `GET` | `/api/properties/public/:slug` | `apiRateLimiter` | Published property details, public units, occupancy counts, and org summary |
| `POST` | `/api/properties/inquiries` | `publicInquiryRateLimiter` | Submits viewing inquiry; encrypts `phone` & `message` via `encryptField()` |

### Authenticated Property Routes (`authenticate`)

| Method | Endpoint | Allowed Roles | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/properties` | Authenticated in org | Lists org properties with `linked_clients`, `occupied_units`, `total_units`, and `open_inquiries` |
| `GET` | `/api/properties/:id` | Authenticated in org | Single unified payload: `units` (with active `lease` + `client`), `linked_clients`, and status counts |
| `POST` | `/api/properties` | `owner`, `manager`, `agent` | Creates property with Zod validation and slug support |
| `PATCH` | `/api/properties/:id` | `owner`, `manager`, `agent` | Updates property details, status, or images |
| `DELETE` | `/api/properties/:id` | `owner`, `manager` | Deletes property unless blocked (`409 Conflict`) by active leases |

### Property Unit Routes (`/api/properties/:id/units`)

Enforces `unit.property_id === propertyId` and `organization_id` matching:

| Method | Endpoint | Allowed Roles | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/properties/:id/units` | Authenticated in org | Lists all units for the property |
| `POST` | `/api/properties/:id/units` | `owner`, `manager`, `agent` | Adds a unit (`vacant`, `occupied`, `maintenance`, `reserved`) |
| `PATCH` | `/api/properties/:id/units/:unitId` | `owner`, `manager`, `agent` | Updates unit details or status |
| `DELETE` | `/api/properties/:id/units/:unitId` | `owner`, `manager` | Deletes unit unless active leases reference it |

</details>

---

[← Auth, Health, Limits & Errors](./a-auth-health-and-errors.md) · [Next: Clients, Inquiries & Leases API →](c-clients-inquiries-and-leases-api.md)
