# Keeping the App Awake & Monitoring

<p class="aio-lead">
Free backend hosting on Render automatically goes to sleep when nobody visits for a short time, causing a noticeable pause on the next click. A tiny check-in ping every 10–12 minutes keeps your server wide awake—without waking the database or spending AI quota.
</p>

---

## Option 1 (Recommended): External Uptime Monitor

Tools like **UptimeRobot** or **cron-job.org** are free, dependable, and alert you immediately if the server ever goes offline:

1. Create a free monitor in **UptimeRobot** or **cron-job.org**.
2. Set the **Request Type (Method)** to **`GET`**.
3. Paste your live health URL: `https://<your-api-url>.onrender.com/api/health`.
4. Set the check interval to **10 or 12 minutes**.

Because `/api/health` skips authentication, database calls, and Gemini AI altogether, every ping finishes in milliseconds with zero extra load.

---

## Option 2: Built-In GitHub Actions Backup Cron

This repository also includes a ready-to-use backup schedule (`.github/workflows/keep-alive.yml`) that pings your server automatically:

1. Open your GitHub repository → **Settings → Secrets and variables → Actions**.
2. Add a secret named **`API_HEALTH_URL`** containing `https://<your-api-url>.onrender.com/api/health`.
3. Open the **Actions** tab → **Keep API Awake** → click **Run workflow** once to confirm a green check.

*(Note: GitHub's scheduled runners can occasionally delay during peak traffic, so pairing with Option 1 gives the smoothest uptime.)*

---

## Scheduled Automation Runner (`POST /api/jobs/run-automations`)

In addition to keeping `/api/health` warm, schedule automated follow-up sequences, 24-hour task/appointment reminders, lease renewal alerts, and weekly KPI snapshots:

- **Method &amp; URL:** `POST https://<your-api-url>.onrender.com/api/jobs/run-automations`
- **Required Header:** `x-cron-secret: <your-CRON_SECRET>` (matching `CRON_SECRET` in Render / `apps/api/.env`)
- **Recommended Interval:** Every **15–60 minutes** via `cron-job.org` or GitHub Actions (or run anytime in-app via `/dashboard/automations`).

---

## Publishing These Docs to GitHub Pages

Your documentation site uses **MkDocs Material** (`mkdocs.yml`) and ships with `.github/workflows/deploy-mkdocs.yml`:

1. Push `mkdocs.yml`, `docs/`, and `.github/workflows/deploy-mkdocs.yml` to `main`.
2. In GitHub **Settings → Pages**, set the publishing source to **Deploy from a branch** → **`gh-pages`** (`/ (root)`).
3. GitHub automatically validates every link (`mkdocs build --strict`) and publishes updates cleanly.

<details markdown="1">
<summary><strong>For Developers: Local Preview Command</strong></summary>

```bash
pip install mkdocs mkdocs-material
mkdocs serve
```

</details>

---

[← Going Live (Vercel, Render & Supabase)](./d-deployment-render-vercel.md) · [Home →](../index.md)
