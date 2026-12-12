# NexaHostGlobal

A clean, independent project for a global domain discovery and web-hosting platform.

## Current phase
This repository currently contains the public landing-page preview only. Domain availability, registration, DNS changes, customer accounts, billing and hosting provisioning are not yet active.

## Architecture
- Frontend: static HTML/CSS/JavaScript, deployed through Render Static Site.
- Backend: dedicated Supabase project `zevdvdgqelqvwknkqszh` (EU West).
- Source control: this GitHub repository.

## Security principles
- Never put Supabase service-role or secret keys in browser code.
- Use server-side functions for privileged operations.
- Enable row-level security on exposed tables and apply least-privilege policies.
- Connect only authorised domain registrar/provider APIs.
- Do not claim a domain is available until a provider confirms it.

## Deployment
Render should publish the repository root as a static site. No build command is required.
