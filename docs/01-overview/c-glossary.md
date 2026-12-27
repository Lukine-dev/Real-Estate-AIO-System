# Plain-English Glossary

<p class="aio-lead">
New to software terms like <em>monorepo</em>, <em>API</em>, or <em>encryption</em>? Keep this quick reference handy whenever you run into an unfamiliar word across the docs.
</p>

---

## Everyday Definitions

| Term | Plain-English Meaning | How Real Estate AIO Uses It |
| :--- | :--- | :--- |
| **Multi-Tenant** | One shared software platform serving multiple separate companies (tenants/organizations) safely without mixing their data. | Each real estate agency gets its own isolated workspace under an `organization_id`. |
| **API (Application Programming Interface)** | A secure digital messenger that sits between the website screens and the database, checking permissions before reading or saving anything. | `apps/api` validates every request, checks roles, and enforces business rules before touching data. |
| **Monorepo** | Keeping related code projects (website, backend server, and shared definitions) inside a single organized repository instead of separate folders across GitHub. | Holds `apps/web`, `apps/api`, and `packages/shared` side by side so types never fall out of date. |
| **Database Migration** | A numbered blueprint file that creates or updates database tables and security rules in a repeatable order. | Files `001` through `005` in `supabase/migrations/` build all tables, buckets, and policies cleanly. |
| **Row Level Security (RLS)** | Built-in database padlocks ensuring each user can only read or edit the exact rows belonging to their company or personal account. | Stops a user in Organization A or Tenant X from ever accessing records belonging to anyone else. |
| **Encryption vs. Hashing** | **Hashing** scrambles passwords one way so nobody—not even admins—can read them. **Encryption** locks readable info (like phone numbers) with a secret key so authorized staff can still view it when signed in. | Supabase Auth hashes user passwords; `apps/api` encrypts client phones, inquiry messages, and notes using **AES-256-GCM**. |
| **Signed URL** | A temporary, expiring web link (like a VIP guest pass valid for a few minutes) to open or upload a private file safely. | Used so private lease PDFs and repair photos never sit behind permanent public links. |
| **Realtime / WebSockets** | A live two-way connection so new messages appear instantly on screen without refreshing the browser page. | Powers instant chat updates and typing indicators between visitors, tenants, and staff. |
| **Cold Start & Keep-Alive** | Free cloud servers often pause after inactivity, taking a few extra seconds on the first visit (**cold start**). A **keep-alive** sends a tiny check-in ping every 10–12 minutes to keep the server awake. | Our `GET /api/health` endpoint responds instantly to uptime monitors without touching the database or AI quota. |
| **Prototype Provider** | A safe built-in stand-in used to demonstrate checkout flows without charging real credit cards. | `PrototypePaymentProvider` lets teams and tenants test checkout, failed-payment handling, and receipts safely. |

---

[← Who Uses the Platform](./b-roles-and-personas.md) · [Next: How the System Works →](../02-architecture/index.md)
