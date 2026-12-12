# NexaHostGlobal API

Node.js API foundation for the NexaHostGlobal website. It uses Node.js built-in modules and currently has no third-party runtime dependencies.

## Implemented endpoints

- `GET /health` — Render-compatible health check.
- `GET /api/v1/status` — API version and accurately reported capability flags.
- Unknown routes return a structured JSON 404.
- Unsupported methods on known endpoints return a structured JSON 405.

## Runtime protections

- Unique request ID returned in the `X-Request-Id` header and JSON response.
- Exact-origin CORS allowlist. Configure one or more origins using comma-separated `SITE_ORIGINS`; `SITE_ORIGIN` remains supported for compatibility.
- Fixed-window per-client rate limiting with `429` and `Retry-After`.
- Expired rate-limit buckets are cleaned up; the bucket count is bounded.
- Proxy client IP handling is opt-in with `TRUST_PROXY=true`. On Render, the API uses the validated `CF-Connecting-IP` header and deliberately ignores caller-controllable `X-Forwarded-For`.
- Bounded Node HTTP request/header/keep-alive timeouts.
- Graceful shutdown on SIGTERM and SIGINT.
- Security-oriented response headers and no-store API responses.

## Run locally

Requires Node.js 20 or newer.

```bash
npm start
```

The API listens on `PORT` (default `10000`) and binds to `0.0.0.0`.

## Test

From the repository root:

```bash
npm test
npm run check
```

Or from this directory:

```bash
npm test
npm run check
```

The tests use Node's built-in test runner and do not require external services.

## Render configuration

The existing Render API service is linked to the repository root and currently uses:

- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Health check path: set to `/health`
- `SITE_ORIGIN=https://nexahostglobal-site.onrender.com`
- `TRUST_PROXY=true`

Keep the current service and repository connection; do not create a duplicate API service.

## Not yet implemented

This is an API foundation, not a production customer-hosting backend. Customer authentication, persistent database storage, payments, admin authorization, domain registrar integration, hosting provisioning, invoices and support-ticket workflows are not implemented. Do not send customer passwords, payment details or secrets to the current endpoints.
