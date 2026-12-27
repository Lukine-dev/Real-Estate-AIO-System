# Local Development Setup

Follow these steps to run **@real-estate/shared**, **@real-estate/api**, and **@real-estate/web** locally.

---

## 🧰 Prerequisites

- **Node.js `>= 20.0.0`** (`engines` field in root `package.json`)
- **npm** (workspaces enabled)
- A configured **Supabase** project with migrations `001`–`005` applied

---

## 🚀 Step-by-Step Setup

### 1. Install Dependencies

From the repository root:

```bash
npm install
```

### 2. Configure Environment Files

Copy both template files and enter your own project credentials (see [Environment Variables Reference](./b-environment-variables.md)):

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

On Windows PowerShell:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

### 3. Build Shared Workspace Types First

Both `@real-estate/api` and `@real-estate/web` import `@real-estate/shared`, so compile the shared workspace before running individual services:

```bash
npm run build:shared
```

### 4. Start Development Servers

Run both API (`http://localhost:4000`) and Vite Web SPA (`http://localhost:5173`) concurrently:

```bash
npm run dev
```

Or run them individually:

```bash
npm run dev:api
npm run dev:web
```

---

## 🧪 Verification Commands

```bash
# Typecheck all 3 workspaces
npm run typecheck

# Full production compilation (shared -> api -> web)
npm run build
```

---

[⬅️ Section Index](./index.md) | [Next ➡️ Environment Variables Reference](./b-environment-variables.md)
