# Storage Buckets & Signed URLs

Media and legal documents are stored in **five Supabase Storage buckets** configured in `002_storage_buckets.sql` and `004_property_images_bucket.sql`.

---

## 🪣 Bucket Inventory

| Bucket ID | Visibility | Max File Size | Allowed MIME Types | Storage Path Convention | Migration |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`org-logos`** | Public read | 5 MB (`5242880`) | `image/png`, `image/jpeg`, `image/webp`, `image/svg+xml` | `<organization_id>/...` | `002` |
| **`avatars`** | Public read | 5 MB (`5242880`) | `image/png`, `image/jpeg`, `image/webp` | `<organization_id>/<user_id>/...` | `002` |
| **`property-images`** | Public read | 10 MB (`10485760`) | `image/png`, `image/jpeg`, `image/webp` | `<organization_id>/<property_id>/<filename>` | `004` |
| **`lease-docs`** | **Private** | 20 MB (`20971520`) | `application/pdf`, `image/png`, `image/jpeg` | `<organization_id>/...` | `002` |
| **`maintenance-attachments`** | **Private** | 15 MB (`15728640`) | `image/png`, `image/jpeg`, `image/webp`, `application/pdf` | `<organization_id>/...` | `002` |

---

## 🔐 Private Storage Access Pattern

Private buckets (`lease-docs` and `maintenance-attachments`) are **never** exposed via public URLs. Instead, `apps/api/src/modules/storage/storage.routes.ts` brokers short-lived signed URLs after checking authentication, role, and tenant path prefix (`assertOrgScopedStoragePath` / folder prefix matching `req.auth.organizationId`):

1. **Uploading a Private Document or Attachment:**
   - Client requests `POST /api/storage/signed-upload-url` with `{ bucket, filePath }`.
   - API verifies `organization_id` prefix and creates a signed upload token/URL.
   - Browser uploads binary directly to Supabase Storage without routing large files through Express memory.
2. **Reading a Private Lease PDF or Attachment:**
   - Client requests `POST /api/storage/signed-read-url` with `{ bucket, filePath }`.
   - API verifies caller authorization and returns a time-limited signed URL for temporary viewing/downloading.
3. **Uploading Public Property Photos:**
   - Staff (`owner`, `manager`, `agent`) call `POST /api/storage/property-image-upload-url` targeting the `property-images` bucket (`10 MB` limit), storing clean public CDN URLs in `properties.cover_image_url` and `properties.gallery_urls`.

---

[⬅️ RLS & RBAC Policies](./b-rls-rbac-policies.md) | [Next ➡️ Field-Level AES-256-GCM Encryption](./d-field-encryption.md)
