# Environment Variables Reference

Real Estate AIO strictly isolates server-side secrets inside `apps/api` while keeping browser variables inside `apps/web`.

> [!WARNING]
> Never place `SUPABASE_SERVICE_ROLE_KEY`, `FIELD_ENCRYPTION_KEY`, `FIELD_ENCRYPTION_PREVIOUS_KEY`, or `GEMINI_API_KEY` into `apps/web/.env` or any `VITE_*` variable.

---

## 🖥️ Backend Variables (`apps/api/.env`)

Defined and validated via Zod at startup in `apps/api/src/config/env.ts` (template: `apps/api/.env.example`):

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Optional | `development` | `development`, `test`, or `production` (hides stack/internal details on 500 errors in production) |
| `PORT` | Optional | `4000` | Express listening port |
| `CORS_ORIGIN` | Optional | `http://localhost:5173` | Allowed frontend origin(s), e.g., `https://<your-app>.vercel.app` (comma-separated supported) |
| `SUPABASE_URL` | **Yes** | — | Supabase project URL (`https://<your-project-ref>.supabase.co`) |
| `SUPABASE_ANON_KEY` | **Yes** | — | Supabase anon key used when instantiating user-scoped RLS clients |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | — | Server-only admin key for auth verification, storage signing, and seeding |
| `FIELD_ENCRYPTION_KEY` | Recommended | — | 32-byte hex/base64 key for AES-256-GCM PII encryption |
| `FIELD_ENCRYPTION_PREVIOUS_KEY` | Optional | — | Previous encryption key retained temporarily during zero-downtime key rotation |
| `GEMINI_API_KEY` | Optional | — | Google Gemini API key (if omitted, `GeminiAiProvider` returns safe local fallback responses) |
| `GEMINI_MODEL` | Optional | `gemini-2.5-flash` | Target Gemini model identifier |

Generate a 32-byte hex key for `FIELD_ENCRYPTION_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 🌐 Frontend Variables (`apps/web/.env`)

Template: `apps/web/.env.example`:

| Variable | Required | Example Value | Purpose |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | **Yes** | `https://<your-project-ref>.supabase.co` | Public Supabase URL for Auth & Realtime WebSockets |
| `VITE_SUPABASE_ANON_KEY` | **Yes** | `<your-supabase-anon-key>` | Public anon key safe for browser usage with RLS |
| `VITE_API_BASE_URL` | **Yes** | `http://localhost:4000/api` (dev) / `https://<your-api>.onrender.com/api` (prod) | Target base URL for `apiClient` REST requests |

---

[⬅️ Local Development Setup](./a-local-development.md) | [Next ➡️ Database Migrations & Encrypted Seeding](./c-database-seeding.md)
