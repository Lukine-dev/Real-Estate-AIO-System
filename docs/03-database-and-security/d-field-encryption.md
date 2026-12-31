# Readable Data Encryption

<p class="aio-lead">
Passwords should never be readable—even by admins—so Supabase hashes them one way. However, client phone numbers, notes, and inquiry messages <em>do</em> need to be read by your team, so Real Estate AIO locks them with strong two-way encryption instead.
</p>

<div class="aio-summary-box">
  <strong>Why this matters:</strong> If anyone ever peeks directly at the raw database tables, client phone numbers, personal profiles, and inquiry messages appear as scrambled unreadable text—yet authorized staff see clean text automatically inside the dashboard.
</div>

---

## Which Personal Fields Are Encrypted

Whenever data is saved through the API (or our demo seeder), the server automatically scrambles these **readable contact & note fields** before saving, and unlocks them only after verifying who is signed in:

| Where It Lives | Protected Fields |
| :--- | :--- |
| **Company Settings** (`organizations`) | Organization contact phone number |
| **User Profiles** (`profiles`) | Personal phone number |
| **CRM Client Records** (`clients`) | Client phone number & private staff notes |
| **Viewing Inquiries** (`viewing_inquiries`) | Prospect phone number & inquiry message |
| **Contractors & Vendors** (`vendors`) | Vendor email address & phone number |

---

## Graceful Compatibility & Key Rotation

- **Works Seamlessly With Older Rows:** If an older test row was inserted before encryption was turned on, the reader detects that it lacks the encrypted prefix and displays it cleanly without crashing.
- **Zero-Downtime Key Updates:** Companies can rotate to a brand-new secret key anytime—existing rows continue opening smoothly using a temporary backup key until refreshed.

---

<details markdown="1">
<summary><strong>For Developers: AES-256-GCM Cipher Format, Crypto Helper & Key Rotation Steps</strong></summary>

Implemented in `apps/api/src/lib/crypto.ts`:

- **Algorithm:** `AES-256-GCM` authenticated encryption with a fresh **12-byte IV** per write and auth-tag verification.
- **Stored Format:** `enc:v1:<iv>:<authTag>:<ciphertext>`
- **Environment Keys (Server-Only):**
  - `FIELD_ENCRYPTION_KEY` — 32-byte key (64-char hex or base64).
  - `FIELD_ENCRYPTION_PREVIOUS_KEY` — Optional fallback key checked during `decryptField()`.

### Generating & Rotating Keys

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

1. Copy your current production `FIELD_ENCRYPTION_KEY` into `FIELD_ENCRYPTION_PREVIOUS_KEY`.
2. Assign the newly generated 64-character hex string to `FIELD_ENCRYPTION_KEY`.
3. Restart `apps/api`. All new writes use the new key while historical rows continue decrypting smoothly.

> **Security Rule:** Never expose `FIELD_ENCRYPTION_KEY` or `FIELD_ENCRYPTION_PREVIOUS_KEY` to `apps/web` or any `VITE_*` variable.

</details>

---

[← Document & Photo Storage](./c-storage-buckets.md) · [Next: Screens & User Guides →](../05-frontend-modules/index.md)
