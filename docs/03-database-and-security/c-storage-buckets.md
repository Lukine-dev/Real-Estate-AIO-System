# Document & Photo Storage

<p class="aio-lead">
Real Estate AIO separates public marketing photos from private contracts and repair attachments—so listing pictures load fast while legal leases stay strictly locked behind expiring guest passes.
</p>

---

## Public Folders vs. Private Vaults

| Folder (Bucket) | Who Can See It | What Goes Inside | Size Limit |
| :--- | :--- | :--- | :--- |
| **`property-images`** | <span class="aio-badge">Public</span> Anyone browsing listings | Property cover photos and listing gallery pictures | Up to 10 MB |
| **`org-logos`** | <span class="aio-badge">Public</span> Anyone viewing branded pages | Agency company logos uploaded in Settings | Up to 5 MB |
| **`avatars`** | <span class="aio-badge">Public</span> Signed-in profiles | User profile photos uploaded by staff or tenants | Up to 5 MB |
| **`lease-docs`** | **Private Vault** — expiring links only | Signed lease PDFs and contract scans | Up to 20 MB |
| **`maintenance-attachments`** | **Private Vault** — expiring links only | Tenant repair photos and PDF documents | Up to 15 MB |

---

## How Private Files Stay Protected

Private lease contracts and maintenance attachments **never** receive permanent web URLs that someone could guess or bookmark outside the system:

1. **Uploading Safely:** When a tenant attaches a photo to a repair ticket (or staff uploads a lease PDF), the backend server first confirms they belong to that company, then hands the browser a one-time upload pass straight to Supabase Storage.
2. **Opening Safely:** When an authorized staff member or tenant clicks **View Lease PDF**, the backend verifies permissions again and issues a short-lived **Signed URL** that automatically expires shortly afterward.

---

<details markdown="1">
<summary><strong>For Developers: Bucket Policies, MIME Restrictions & Storage Endpoints</strong></summary>

### Bucket Specifications (`002_storage_buckets.sql` & `004_property_images_bucket.sql`)

| Bucket ID | Path Convention | Allowed MIME Types | Upload Guard |
| :--- | :--- | :--- | :--- |
| `org-logos` | `<organization_id>/...` | `image/png`, `image/jpeg`, `image/webp`, `image/svg+xml` | Authenticated staff/admin matching org folder |
| `avatars` | `<organization_id>/<user_id>/...` | `image/png`, `image/jpeg`, `image/webp` | Authenticated owner matching org + user folder |
| `property-images` | `<organization_id>/<property_id>/<filename>` | `image/png`, `image/jpeg`, `image/webp` | Staff (`owner`, `manager`, `agent`) matching org folder |
| `lease-docs` | `<organization_id>/...` | `application/pdf`, `image/png`, `image/jpeg` | Private signed URLs via `/api/storage/*` only |
| `maintenance-attachments` | `<organization_id>/...` | `image/png`, `image/jpeg`, `image/webp`, `application/pdf` | Private signed URLs via `/api/storage/*` only |

### Signed URL Endpoints (`apps/api/src/modules/storage/storage.routes.ts`)

- `POST /api/storage/signed-read-url` — Brokers short-lived read URLs for `lease-docs` and `maintenance-attachments` after verifying `req.auth.organizationId` prefix via `assertOrgScopedStoragePath`.
- `POST /api/storage/signed-upload-url` — Issues scoped upload URLs for private buckets.
- `POST /api/storage/property-image-upload-url` — Staff-only (`owner`, `manager`, `agent`) upload URL for `property-images`.

</details>

---

[← Permissions & Tenant Isolation](./b-rls-rbac-policies.md) · [Next: Readable Data Encryption →](d-field-encryption.md)
