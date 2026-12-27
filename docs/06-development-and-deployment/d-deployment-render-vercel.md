# Going Live (Vercel, Render & Supabase)

<p class="aio-lead">
Real Estate AIO runs smoothly across three specialized cloud services: <strong>Vercel</strong> delivers the fast website, <strong>Render</strong> runs the security & AI backend, and <strong>Supabase</strong> stores your database and files.
</p>

<div class="aio-summary-box">
  <strong>Should you push the code to GitHub?</strong> Yes! Even if you deployed manually once, connecting GitHub lets Vercel and Render rebuild automatically on every update—and activates your keep-alive and documentation workflows.
</div>

---

## Launch Checklist in 3 Steps

1. **Publish the Backend API on Render (`render.yaml`):**
   - Uses the repository's pre-configured `render.yaml` blueprint so Render compiles `@real-estate/shared` first, starts `@real-estate/api`, and watches `/api/health`.
   - Set `CORS_ORIGIN` on Render to match your live Vercel website URL so browsers trust cross-domain calls.
2. **Publish the Website on Vercel (`apps/web`):**
   - Point Vercel at your GitHub repo's `apps/web` app, configure Vite builds via the shared workspace, and supply the three `VITE_*` public environment variables pointing to Supabase and your Render API URL.
3. **Update Supabase Login Redirects:**
   - Inside Supabase **Authentication → URL Configuration**, set your production Vercel address as the **Site URL** and allow both `https://<your-app>.vercel.app/**` and `http://localhost:5173/**` in redirect URLs.

---

<details markdown="1">
<summary><strong>For Developers: Exact Render & Vercel Build Settings</strong></summary>

### Render Blueprint (`render.yaml`)

- **Service Type:** Web (`real-estate-aio-api`, Node runtime)
- **Build Command:** `npm ci && npm run build --workspace=@real-estate/shared && npm run build --workspace=@real-estate/api`
- **Start Command:** `npm run start --workspace=@real-estate/api`
- **Health Check Path:** `/api/health`
- **Proxy Note:** `apps/api/src/app.ts` enables `app.set('trust proxy', 1)` so Render's forwarded IP headers pass `express-rate-limit` cleanly.
- **Required Render Env Vars:** `CORS_ORIGIN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `FIELD_ENCRYPTION_KEY`, and optional `GEMINI_API_KEY` (`GEMINI_MODEL=gemini-2.5-flash`).

### Vercel Settings (`apps/web`)

| Setting | Value |
| :--- | :--- |
| **Root Directory** | `apps/web` (or repo root using workspace flags) |
| **Framework Preset** | Vite |
| **Build Command** | `npm run build --workspace=@real-estate/shared && npm run build --workspace=@real-estate/web` |
| **Output Directory** | `dist` |
| **Env Vars** | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL` |

</details>

---

[← Database Setup & Sample Data](./c-database-seeding.md) · [Next: Keeping the App Awake & Monitoring →](e-keep-alive-and-operations.md)
