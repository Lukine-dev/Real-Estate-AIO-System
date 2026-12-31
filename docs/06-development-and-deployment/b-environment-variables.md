# Environment Keys Reference

<p class="aio-lead">
Real Estate AIO stores configuration settings in two separate places so secret keys stay locked inside the backend server while public website addresses stay safely separated.
</p>

<div class="aio-summary-box">
  <strong>Golden security rule:</strong> Only the website file (<code>apps/web/.env</code>) is allowed to start names with <code>VITE_</code>. Never place your encryption key, AI key, or Supabase service-role key inside the website configuration.
</div>

---

## Which Keys Live Where?

- **Backend Keys (`apps/api/.env`):** Hold sensitive passwords and secret keys—used for verifying logins, unlocking encrypted phone numbers, signing private PDF links, and calling Google Gemini AI.
- **Website Keys (`apps/web/.env`):** Hold only your public Supabase project URL, public anon key (protected by database Row Level Security), and the address where the backend API lives.

---

<details markdown="1" open>
<summary><strong>For Developers: Complete Variable Tables & Key Generator</strong></summary>

### Backend Variables (`apps/api/.env` — from `apps/api/.env.example`)

Validated on startup via Zod in `apps/api/src/config/env.ts`:

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Optional | `development` | `development`, `test`, or `production` |
| `PORT` | Optional | `4000` | Express server port |
| `CORS_ORIGIN` | Optional | `http://localhost:5173` | Allowed frontend origin(s), comma-separated |
| `SUPABASE_URL` | **Yes** | — | Supabase project URL (`https://<your-project-ref>.supabase.co`) |
| `SUPABASE_ANON_KEY` | **Yes** | — | Public Supabase anon key used for user-scoped RLS queries |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | — | Server-only admin key for auth checks, storage signing, and seeding |
| `FIELD_ENCRYPTION_KEY` | Recommended | — | 32-byte hex/base64 key for AES-256-GCM PII encryption |
| `FIELD_ENCRYPTION_PREVIOUS_KEY` | Optional | — | Backup key retained during zero-downtime key rotation |
| `GEMINI_API_KEY` | Optional | — | Google Gemini API key (omitting triggers clean local fallback chat replies) |
| `GEMINI_MODEL` | Optional | `gemini-2.5-flash` | Gemini model ID |
| `CRON_SECRET` | Recommended | — | Shared secret required in `x-cron-secret` header for `POST /api/jobs/run-automations` |
| `INQUIRY_WEBHOOK_SECRET` | Recommended | — | Shared secret checked in `x-webhook-secret` header on `POST /api/inquiries/webhook/:source` |
| `RESEND_API_KEY` | Optional | — | Resend email API key (omitting logs automated emails cleanly in dev console) |
| `MAIL_FROM` | Optional | `EstateOS <noreply@estateos.local>` | Sender header for automated sequence & booking confirmation emails |

**Generate a 32-byte hex encryption key:**

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Website Variables (`apps/web/.env` — from `apps/web/.env.example`)

| Variable | Required | Example Value | Purpose |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | **Yes** | `https://<your-project-ref>.supabase.co` | Public Supabase URL for Auth & Realtime WebSockets |
| `VITE_SUPABASE_ANON_KEY` | **Yes** | `<your-supabase-anon-key>` | Public anon key gated by database RLS |
| `VITE_API_BASE_URL` | **Yes** | `http://localhost:4000/api` | Target API base URL (`https://<your-api>.onrender.com/api` in prod) |

</details>

---

[← Local Quick Start](./a-local-development.md) · [Next: Database Setup & Sample Data →](c-database-seeding.md)
