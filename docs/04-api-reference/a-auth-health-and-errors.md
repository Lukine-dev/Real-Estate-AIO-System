# Auth, Health, Rate Limits & Errors

Every HTTP request to `apps/api/src/app.ts` traverses a hardened middleware pipeline before reaching feature routers.

---

## 🩺 Lightweight Health Check

| Method | Path | Auth | Middleware Bypass | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | None | Mounted **before** `apiRateLimiter`, strict `CORS_ORIGIN`, auth, Supabase queries, and Gemini calls | `200 OK` JSON |

Example response (`apps/api/src/modules/health/health.routes.ts`):

```json
{
  "status": "ok",
  "uptime": 124.51,
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

> [!NOTE]
> `app.set('trust proxy', 1)` is configured before rate limiting so Render reverse-proxy `X-Forwarded-For` headers do not trigger `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR`.

---

## 🛡️ Security Middleware Pipeline

1. **`helmet`:** Sets protective HTTP response headers.
2. **Permissive Health CORS + Strict App CORS:** `GET /api/health` permits monitoring pings from any origin; all `/api/*` endpoints enforce `CORS_ORIGIN` (comma-separated origins supported).
3. **JSON Body Limit & Sanitization:** `express.json({ limit: '2mb' })` followed by `sanitizeRequest` (`src/middleware/sanitize.ts`), which strips null bytes and non-printable ASCII control characters and drops `__proto__`, `constructor`, and `prototype` keys.
4. **Authentication (`authenticate` / `optionalAuth`):**
   - Expects `Authorization: Bearer <supabase-jwt>`.
   - Calls `supabaseAdmin.auth.getUser(token)`, verifies an active `public.profiles` row (`is_active === true`), and populates `req.auth`.

---

## ⏱️ Rate Limiters (`apps/api/src/middleware/rateLimiters.ts`)

| Limiter | Window | Max Requests | Applied To |
| :--- | :--- | :--- | :--- |
| `apiRateLimiter` | 15 minutes | `300` | Baseline `/api/*` routes (after `/api/health`) |
| `publicInquiryRateLimiter` | 15 minutes | `15` | `POST /api/properties/inquiries` |
| `chatRateLimiter` | 15 minutes | `60` | `POST /api/chat/conversations`, `POST /api/chat/conversations/:id/messages` |
| `authSensitiveRateLimiter` | 15 minutes | `30` | `POST /api/profiles/team/invite`, `PATCH /api/profiles/team/:userId`, `DELETE /api/profiles/team/:userId` |

Rate-limit rejections return HTTP `429` with code `RATE_LIMIT_EXCEEDED`.

---

## ❌ Error Envelope & HTTP Status Codes

Errors are centralized through `errorHandler` and `notFoundHandler` (`src/middleware/errorHandler.ts`, `src/common/errors.ts`):

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": {}
  }
}
```

| Exception Class | Status | Code | Typical Trigger |
| :--- | :--- | :--- | :--- |
| `ZodError` | `400` | `VALIDATION_ERROR` | Schema mismatch on body/query/params |
| `BadRequestError` | `400` | `BAD_REQUEST` | Invalid state transition or malformed path |
| `UnauthorizedError` | `401` | `UNAUTHORIZED` | Missing, invalid, or expired Bearer JWT |
| `ForbiddenError` | `403` | `FORBIDDEN` | Disallowed RBAC role or deactivated user (`is_active = false`) |
| `NotFoundError` | `404` | `NOT_FOUND` | Missing route or non-existent tenant-scoped record |
| `ConflictError` | `409` | `CONFLICT` | Double-booking an occupied unit or deleting an entity with active leases |

---

[⬅️ Section Index](./index.md) | [Next ➡️ Properties & Units API](./b-properties-and-units-api.md)
