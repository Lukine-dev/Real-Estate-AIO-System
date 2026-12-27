# Production Deployment (Vercel, Render, Supabase)

Real Estate AIO is designed to deploy directly from a **single GitHub monorepo** into **Render** (`apps/api`), **Vercel** (`apps/web`), and **Supabase Cloud**.

---

## 🔗 Why Push to GitHub First

Both Render Blueprints (`render.yaml`) and Vercel Git Integrations watch branches in your GitHub repository to trigger automated rebuilds, preserve deployment history, and allow GitHub Actions workflows (like `keep-alive.yml` and `deploy-mkdocs.yml`) to run cleanly.

---

## ⚙️ 1. Deploy Backend (`apps/api`) on Render

Root `render.yaml` configures the API web service (`real-estate-aio-api`):

- **Build Command:** `npm ci && npm run build --workspace=@real-estate/shared && npm run build --workspace=@real-estate/api`
- **Start Command:** `npm run start --workspace=@real-estate/api`
- **Health Check Path:** `/api/health`
- **Reverse Proxy Compatibility:** `apps/api/src/app.ts` enables `app.set('trust proxy', 1)` before `express-rate-limit` so Render's forwarded IP headers are parsed accurately.

Set the remaining secrets in Render Dashboard (`sync: false` keys from `render.yaml`):
- `CORS_ORIGIN`: Your production Vercel URL (e.g., `https://<your-app>.vercel.app`)
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `FIELD_ENCRYPTION_KEY` (must match the key used when seeding)
- `GEMINI_API_KEY` (optional)

---

## 🌐 2. Deploy Frontend (`apps/web`) on Vercel

Configure the Vercel project from the same GitHub repository:

| Setting | Value |
| :--- | :--- |
| **Root Directory** | `apps/web` (or monorepo root with workspace build) |
| **Framework Preset** | Vite |
| **Install Command** | `npm install` (from monorepo root if needed so `@real-estate/shared` links properly) |
| **Build Command** | `npm run build --workspace=@real-estate/shared && npm run build --workspace=@real-estate/web` |
| **Output Directory** | `dist` (under `apps/web`) |

Environment variables in Vercel:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_API_BASE_URL` = `https://<your-api-service>.onrender.com/api`

---

## 🔐 3. Configure Supabase Auth & Storage

In your Supabase Dashboard:

1. **Authentication → URL Configuration:**
   - Set **Site URL** to `https://<your-app>.vercel.app`.
   - Add redirect URLs for both production (`https://<your-app>.vercel.app/**`) and local dev (`http://localhost:5173/**`).
2. **Storage:** Ensure migrations `002` and `004` created all 5 buckets (`org-logos`, `avatars`, `property-images`, `lease-docs`, `maintenance-attachments`).

---

[⬅️ Database Migrations & Encrypted Seeding](./c-database-seeding.md) | [Next ➡️ Keep-Alive & Operations Guide](./e-keep-alive-and-operations.md)
