# NexaHostGlobal

A developing platform for domain discovery and website hosting services.

## Current development phase

The public frontend is being built and deployed as a static website. The pages currently provide service information and clearly labelled previews. Live domain availability, registrations, customer accounts, billing, DNS changes and hosting provisioning are not active.

## Current stack

- Frontend: HTML, CSS and JavaScript.
- Source control: GitHub.
- Frontend deployment: Render Static Site, tracking the `main` branch.
- Backend and database: planned for a later phase after the frontend is complete and reviewed.

## Deployment

Render publishes the repository root as a static site:
- Build command: leave blank.
- Publish directory: `.`.
- Branch: `main`.

Each commit to `main` triggers an automatic deployment.

## Security and service accuracy

- Never put private API keys, database service keys or provider credentials in browser code.
- Privileged actions must be handled by a secure backend.
- Use authorised registrar and hosting-provider integrations.
- Do not claim that a domain is available until a registrar confirms it.
- Publish actual provider-backed prices and renewal terms before enabling checkout.
- Keep preview forms clearly labelled until message delivery and account services are connected.
