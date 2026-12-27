# Field-Level AES-256-GCM Encryption

Passwords are handled exclusively via one-way hashing inside **Supabase Auth**. Because CRM phone numbers, notes, inquiry messages, and organization contact numbers must remain **readable** to authorized users in the UI, Real Estate AIO implements authenticated symmetric encryption in `apps/api/src/lib/crypto.ts`.

---

## 🔑 Cipher Format & Configuration

- **Algorithm:** `AES-256-GCM` with a random **12-byte Initialization Vector (IV)** per write and authenticated tag verification.
- **Stored Format:**

```text
enc:v1:<iv>:<authTag>:<ciphertext>
```

- **Environment Variables (Server-Only):**
  - `FIELD_ENCRYPTION_KEY`: Primary 32-byte key (64-character hex string or base64 equivalent).
  - `FIELD_ENCRYPTION_PREVIOUS_KEY`: Optional previous key tried automatically during decryption to support zero-downtime key rotation.
- **Graceful Read Fallback:** Any legacy or SQL-seeded row that does not start with the `enc:v1:` prefix is returned cleanly without crashing decryption, while all API writes and `apps/api/scripts/seed.ts` encrypt fields before persistence.

---

## 🛡️ Encrypted Database Columns

The following 6 readable PII fields are encrypted in the Express service layer before writing to Supabase and decrypted only after JWT, tenant membership, and RBAC checks pass:

| Table | Column(s) |
| :--- | :--- |
| **`organizations`** | `contact_phone` |
| **`profiles`** | `phone` |
| **`clients`** | `phone`, `notes` |
| **`viewing_inquiries`** | `phone`, `message` |

---

## 🔄 Key Rotation Workflow

`apps/api/src/lib/crypto.ts` includes key-rotation support:

1. Generate a new 32-byte hex key:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. Move your existing production key into `FIELD_ENCRYPTION_PREVIOUS_KEY`.
3. Set the newly generated key as `FIELD_ENCRYPTION_KEY` in Render / `apps/api/.env`.
4. New writes automatically encrypt with the new key (`FIELD_ENCRYPTION_KEY`), while reads seamlessly fall back to `FIELD_ENCRYPTION_PREVIOUS_KEY` for older rows until re-saved or re-encrypted.

---

> [!CAUTION]
> Never expose `FIELD_ENCRYPTION_KEY` or `FIELD_ENCRYPTION_PREVIOUS_KEY` to `apps/web`, client bundles, or public documentation. Never seed production environments with unencrypted PII when strict decryption validation is expected—use `npm run seed --workspace=@real-estate/api`.

---

[⬅️ Storage Buckets & Signed URLs](./c-storage-buckets.md) | [Next ➡️ 04 — API Reference](../04-api-reference/index.md)
