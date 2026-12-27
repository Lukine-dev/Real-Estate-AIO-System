# Live Chat & AI Concierge

<p class="aio-lead">
Prospective renters get instant, accurate answers while browsing a listing—and active tenants can message property staff directly—thanks to live two-way messaging paired with a smart AI concierge.
</p>

<div class="aio-summary-box">
  <strong>Human-in-the-loop control:</strong> The AI concierge handles routine questions automatically using real property and lease details, and staff can switch AI off on any thread with one click to reply personally.
</div>

---

## How Messaging Works for Everyone

- **Floating Chat Bubble (`/` & `/properties/:slug`):** Visitors can ask about bedrooms, rent, location, or availability on the spot without creating an account.
- **Live Typing & Instant Delivery:** Messages arrive immediately in the chat box with live typing indicators—no page refresh required.
- **Context-Aware Replies:** When a visitor chats from a specific listing page, the AI already knows which property they are looking at; when a signed-in tenant chats, it knows their lease summary too.
- **Staff Inbox & AI Switch (`/dashboard/chat`):** Team members monitor incoming chats from both public visitors and tenants, toggle **AI Concierge ON / OFF** per conversation, and jump straight into the thread.

---

<details markdown="1">
<summary><strong>For Developers: Realtime Hook, Gemini Provider & Fallback Design</strong></summary>

- **Frontend Hook (`apps/web/src/features/chat/useRealtimeChat.ts`):**
  - Hydrates history via `GET /api/chat/conversations/:id/messages` (appending `?visitor_token=...` for unauthenticated guests).
  - Subscribes to `supabase.channel('chat:' + conversationId)` listening for `postgres_changes` `INSERT` events on `public.chat_messages` and Presence state for typing indicators.
- **Frontend Widget (`FloatingChatWidget.tsx`):** Automatically binds `organizationId` and optional `propertyId` context when opening a conversation.
- **Backend AI Provider (`apps/api/src/modules/chat/gemini-ai.provider.ts`):**
  - Calls Google Gemini (`GEMINI_MODEL`, default `gemini-2.5-flash`) exclusively on the server using header `x-goog-api-key`.
  - Passes the last 10 messages plus organization currency, property summary, and tenant lease summary.
  - Degrades gracefully to a local deterministic fallback (`provider: 'gemini-fallback'`) if `GEMINI_API_KEY` is omitted or upstream returns an error.

</details>

---

[← Client CRM & Tenant Portal](./c-crm-clients-and-tenant-portal.md) · [Next: API Reference →](../04-api-reference/index.md)
