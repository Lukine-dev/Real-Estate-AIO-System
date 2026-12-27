# 04 — API Reference

The Express backend (`@real-estate/api`) exposes REST endpoints under `/api/*`, validating inputs with `@real-estate/shared` Zod schemas and enforcing Supabase JWT authentication, RBAC permissions, sanitization, and rate limiting.

---

## 📚 Contents in This Section

| Document | Description |
| :--- | :--- |
| [Auth, Health, Rate Limits & Errors](./a-auth-health-and-errors.md) | Middleware stack, `/api/health`, rate-limit windows, and uniform JSON error format |
| [Properties & Units API](./b-properties-and-units-api.md) | Public listings, viewing inquiry submission, authenticated portfolio & unit CRUD |
| [Clients, Inquiries & Leases API](./c-clients-inquiries-and-leases-api.md) | Encrypted CRM clients, inquiry conversion, quick-assign, and lease synchronization |
| [Payments, Maintenance, Profiles, Chat & Storage API](./d-payments-maintenance-profiles-chat-storage-api.md) | Prototype billing, tickets, self-service profiles/org settings, Realtime chat, and signed storage URLs |

---

[⬅️ Field-Level Encryption](../03-database-and-security/d-field-encryption.md) | [Next ➡️ Auth, Health, Rate Limits & Errors](./a-auth-health-and-errors.md)
