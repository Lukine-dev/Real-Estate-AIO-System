# Local Quick Start

<p class="aio-lead">
Run the full Real Estate AIO platform on your own computer in four straightforward steps—so you can test listings, dashboard edits, tenant payments, and live chat safely before going live.
</p>

---

## Before You Start

- **Node.js `20` or newer** installed on your machine
- A free **Supabase** project created online (for database, sign-in, and image storage)

---

## 4-Step Setup

1. **Install all workspace packages** from the project's main folder so the website, backend, and shared rules link together.
2. **Copy the two environment templates** (`apps/api/.env.example` and `apps/web/.env.example`) into `.env` files and fill in your Supabase keys.
3. **Compile the shared rulebook (`@real-estate/shared`)** once so both apps share the latest forms and statuses.
4. **Launch both apps together** (`http://localhost:5173` for the website, `http://localhost:4000` for the API).

---

<details markdown="1" open>
<summary><strong>For Developers: Exact Terminal Commands</strong></summary>

### 1. Install Dependencies

```bash
npm install
```

### 2. Copy Environment Files

**macOS / Linux / Git Bash:**
```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

**Windows PowerShell:**
```powershell
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

### 3. Build Shared Types & Start Both Dev Servers

```bash
npm run build:shared
npm run dev
```

Or run each server separately:

```bash
npm run dev:api
npm run dev:web
```

### 4. Verify Code Health

```bash
npm run typecheck
npm run build
```

</details>

---

[← Setup & Hosting](./index.md) · [Next: Environment Keys Reference →](b-environment-variables.md)
