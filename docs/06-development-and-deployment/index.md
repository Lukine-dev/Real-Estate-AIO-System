# 06 — Development & Deployment

This section provides the practical runbooks for running the workspace locally, configuring environment variables, seeding encrypted demo records, deploying to Render and Vercel, and keeping the free-tier API warm.

---

## 📚 Contents in This Section

| Document | Description |
| :--- | :--- |
| [Local Development Setup](./a-local-development.md) | Prerequisites, npm workspace install, build order, and verification commands |
| [Environment Variables Reference](./b-environment-variables.md) | Exact variable matrix for `apps/api` and `apps/web` (with placeholder guidance only) |
| [Database Migrations & Encrypted Seeding](./c-database-seeding.md) | Applying SQL migrations `001`–`005` and running `apps/api/scripts/seed.ts` safely |
| [Production Deployment (Vercel, Render, Supabase)](./d-deployment-render-vercel.md) | Monorepo deployment configuration, `render.yaml`, CORS, and Supabase Auth redirect setup |
| [Keep-Alive & Operations Guide](./e-keep-alive-and-operations.md) | `/api/health` cron monitoring (`cron-job.org` / `UptimeRobot` / `.github/workflows/keep-alive.yml`) & MkDocs Pages |

---

[⬅️ Realtime Chat & AI Concierge](../05-frontend-modules/d-realtime-chat-and-ai-concierge.md) | [Next ➡️ Local Development Setup](./a-local-development.md)
