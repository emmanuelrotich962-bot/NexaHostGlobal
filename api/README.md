# NexaHostGlobal API

This directory contains the first deployable API service.

## Endpoints

- `GET /health` — service health check.
- `GET /api/v1/status` — API version and implemented capability flags.

## Run locally

```bash
cd api
npm start
```

The service uses Node.js built-in modules and requires Node.js 20 or newer.

## Render configuration

- Root directory: `api`
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Environment variable: `SITE_ORIGIN=https://nexahostglobal-site.onrender.com`

## Important

This is an API foundation, not yet a customer production backend. Authentication, persistent database storage, payment processing, admin authorization and hosting provisioning remain disabled until their secure integrations are implemented and tested. Do not send customer passwords, payment details or secrets to these starter endpoints.
