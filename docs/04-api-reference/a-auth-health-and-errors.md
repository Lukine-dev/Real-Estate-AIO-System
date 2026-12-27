# Auth, Health, Limits & Errors

<p class="aio-lead">
Before any request reaches a property, client, or lease record, it passes through protective checkpoints that confirm identity, stop automated spam floods, and return clear error feedback if something goes wrong.
</p>

---

## Built-In Protections in Plain Language

- **Instant Health Check (`/api/health`):** A lightweight heartbeat check that replies immediately without waking up the database or spending AI credits—used by uptime monitors to keep the server responsive.
- **Anti-Spam Rate Limits:** Prevents bots from flooding your viewing inquiry inbox, live chat AI, or team invite controls with rapid automated requests.
- **Human-Friendly Error Messages:** Whether a required form field is missing or an apartment is already leased, the API replies with clear status codes (`400`, `401`, `403`, `404`, `409`, `429`) and readable messages instead of crashing.

---

<details markdown="1" open>
<summary><strong>For Developers: Security Middleware, Rate Limits & Error Envelope</strong></summary>

### Health Check (`apps/api/src/modules/health/health.routes.ts`)

Mounted **before** `apiRateLimiter`, strict `CORS_ORIGIN`, `authenticate`, Supabase calls, and Gemini initialization:

- **Route:** `GET /api/health` → `200 OK`
- **Payload:** `{ "status": "ok", "uptime": <number>, "timestamp": "<iso>" }`
- **Proxy Support:** `app.set('trust proxy', 1)` runs immediately after `express()` so Render `X-Forwarded-For` headers never trigger `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR`.

### Middleware Pipeline (`apps/api/src/app.ts`)

1. `helmet()` security headers
2. Permissive CORS on `/api/health`; strict `CORS_ORIGIN` enforcement on `/api/*`
3. `express.json({ limit: '2mb' })` + `sanitizeRequest` (strips null bytes & ASCII control chars and blocks prototype-pollution keys)
4. `authenticate` / `optionalAuth` verifying Supabase JWTs + active profile check

### Rate Limiters (`apps/api/src/middleware/rateLimiters.ts`)

| Limiter | Window | Max Requests | Targets |
| :--- | :--- | :--- | :--- |
| `apiRateLimiter` | 15 min | `300` | General `/api/*` traffic |
| `publicInquiryRateLimiter` | 15 min | `15` | `POST /api/properties/inquiries` |
| `chatRateLimiter` | 15 min | `60` | Chat conversation start & message routes |
| `authSensitiveRateLimiter` | 15 min | `30` | Team invite, role update, and member removal |

### Standard Error Format (`errorHandler.ts` & `errors.ts`)

```json
{
  "success": false,
  "error": {
    "code": "CONFLICT",
    "message": "Resource conflict"
  }
}
```

| Class / Trigger | Status | Code | Common Cause |
| :--- | :--- | :--- | :--- |
| `ZodError` | `400` | `VALIDATION_ERROR` | Invalid request body, query, or params |
| `BadRequestError` | `400` | `BAD_REQUEST` | Invalid state transition or malformed storage path |
| `UnauthorizedError` | `401` | `UNAUTHORIZED` | Missing, expired, or invalid Bearer token |
| `ForbiddenError` | `403` | `FORBIDDEN` | Role not permitted or account deactivated |
| `NotFoundError` | `404` | `NOT_FOUND` | Unknown route or record outside caller organization |
| `ConflictError` | `409` | `CONFLICT` | Occupied unit conflict or delete blocked by active lease |

</details>

---

[← API Reference](./index.md) · [Next: Properties & Units API →](b-properties-and-units-api.md)
