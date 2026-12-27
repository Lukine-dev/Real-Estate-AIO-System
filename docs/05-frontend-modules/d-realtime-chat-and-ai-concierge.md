# Realtime Chat & AI Concierge

Live messaging combines **Supabase Realtime WebSockets** (`postgres_changes` + Presence) with a swappable backend **`AiProvider`** (`GeminiAiProvider`).

---

## 💬 Frontend Hook & Widget (`apps/web/src/features/chat/`)

- **`useRealtimeChat.ts`:**
  - Hydrates conversation history via `GET /api/chat/conversations/:id/messages` (passing `?visitor_token=...` for unauthenticated public guests).
  - Subscribes to `supabase.channel('chat:' + conversationId)` listening for `INSERT` events on `public.chat_messages` filtered by `conversation_id=eq.<id>`.
  - Tracks live typing indicators using Supabase Realtime Presence (`presence: { key: displayName }`).
- **`<FloatingChatWidget />`:**
  - Embedded on `/` and `/properties/:slug` (and usable inside authenticated layouts).
  - Automatically passes `organizationId` and optional `propertyId` context when creating a conversation so AI answers stay anchored to the listing being viewed.

---

## 🤖 Gemini AI Concierge & Human Takeover

- **`GeminiAiProvider` (`apps/api/src/modules/chat/gemini-ai.provider.ts`):**
  - Sends the last 10 messages alongside organization currency, property summary, and tenant lease context to the Gemini API (`GEMINI_MODEL`, defaulting to `gemini-2.5-flash`).
  - Uses header `x-goog-api-key` exclusively inside `apps/api` — `GEMINI_API_KEY` is never shipped to the browser.
  - Falls back cleanly to a deterministic local response (`gemini-fallback`) if `GEMINI_API_KEY` is unset or an upstream HTTP error occurs.
- **Human Takeover (`DashboardChatPage.tsx`):**
  - Staff members monitor active threads in `/dashboard/chat` and click the AI toggle (`PATCH /api/chat/conversations/:id/ai-toggle`) to disable `ai_enabled` when stepping into a conversation personally.

---

[⬅️ CRM Clients & Tenant Portal](./c-crm-clients-and-tenant-portal.md) | [Next ➡️ 06 — Development & Deployment](../06-development-and-deployment/index.md)
