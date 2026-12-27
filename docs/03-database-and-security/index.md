# 03 — Database & Security

Real Estate AIO relies on a defense-in-depth security model combining PostgreSQL schemas, Row Level Security (RLS), Express RBAC middleware, private Storage signed URLs, and server-side AES-256-GCM field encryption.

---

## 📚 Contents in This Section

| Document | Description |
| :--- | :--- |
| [Database Schema](./a-database-schema.md) | Sequential migrations (`001`–`005`), 12 core tables, triggers, and Realtime publication |
| [RLS & RBAC Policies](./b-rls-rbac-policies.md) | Tenant isolation helpers, role gates, and profile escalation trigger |
| [Storage Buckets & Signed URLs](./c-storage-buckets.md) | Public vs. private buckets, path conventions, MIME/size limits, and short-lived signed URLs |
| [Field-Level AES-256-GCM Encryption](./d-field-encryption.md) | Ciphertext format (`enc:v1`), encrypted fields, graceful fallback, and key rotation |

---

[⬅️ Core Data Flows](../02-architecture/c-data-flows.md) | [Next ➡️ Database Schema](./a-database-schema.md)
