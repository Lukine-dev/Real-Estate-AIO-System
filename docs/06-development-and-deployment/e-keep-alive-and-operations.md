# Keep-Alive & Operations Guide

Render's free web service tier spins down inactive instances after periods of no inbound HTTP traffic. Real Estate AIO includes a zero-DB, unauthenticated health endpoint paired with scheduled pinging so cold starts stay minimal.

---

## 🩺 1. Zero-Overhead Health Endpoint

- **Method & URL:** `GET https://<your-api-url>.onrender.com/api/health`
- **Behavior:** Mounted in `apps/api/src/app.ts` **before** authentication, Supabase calls, Gemini initialization, and API rate limiters (`apps/api/src/modules/health/health.routes.ts`).
- **Response:** `200 OK` with `{ "status": "ok", "uptime": <seconds>, "timestamp": "<iso>" }`.

---

## ⏰ 2. Recommended External Keep-Alive (`cron-job.org` / `UptimeRobot`)

For reliable 10–12 minute intervals on Render free tier:

1. Create a monitor in **UptimeRobot** or **cron-job.org**.
2. Set HTTP Method to **`GET`**.
3. Set Target URL to **`https://<your-api-url>.onrender.com/api/health`**.
4. Set Interval to **Every 10 minutes** (or **12 minutes**).

---

## 🤖 3. GitHub Actions Backup Cron (`.github/workflows/keep-alive.yml`)

The repository ships a scheduled workflow (`*/12 * * * *`) as a built-in backup:

1. Open your GitHub repository → **Settings → Secrets and variables → Actions**.
2. Add a Repository Secret named **`API_HEALTH_URL`** with value `https://<your-api-url>.onrender.com/api/health`.
3. Trigger manually once under **Actions → Keep API Awake → Run workflow** to verify a green `200 OK` curl response.

> [!NOTE]
> GitHub Actions scheduled workflows can experience queue delays during peak UTC minutes, so pairing with an external monitor (`cron-job.org` / `UptimeRobot`) ensures consistent uptime.

---

## 📚 4. Publishing These Docs to GitHub Pages

This documentation repository mirrors the **MkDocs Material** structure (`mkdocs.yml`) and includes `.github/workflows/deploy-mkdocs.yml`:

1. Ensure GitHub **Settings → Pages → Source** is set to **Deploy from a branch** → **`gh-pages`** (`/ (root)`).
2. Commit and push `mkdocs.yml`, `docs/`, and `.github/workflows/deploy-mkdocs.yml` to `main`.
3. GitHub Actions installs `mkdocs-material`, validates links with `mkdocs build --strict`, and publishes the static documentation site automatically.

Preview locally anytime:

```bash
pip install mkdocs mkdocs-material
mkdocs serve
```

---

[⬅️ Production Deployment (Vercel, Render, Supabase)](./d-deployment-render-vercel.md) | [Home 🏠](../index.md)
