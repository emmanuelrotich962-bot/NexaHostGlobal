# METAHOSTGLOBAL

A developing platform for domain discovery and website hosting services.

## Agreed project stack

- **GitHub:** source code, version history, pull requests and automated checks.
- **Render:** Node.js API hosting. Existing Render production services remain on their current `main` branch; do not repoint production to staging.
- **Firebase:** Firebase Authentication, Firestore, Storage and Firebase Hosting preview deployments for the `staging` branch.
- **Supabase:** paused/not used for this project. Do not add Supabase SDKs, environment variables, database calls or deployment dependencies unless the project owner explicitly changes this decision.

## Environments and deployment safety

- Work on the GitHub `staging` branch first.
- Firebase Hosting previews are deployed from `staging` through GitHub Actions.
- The existing Render API and static-site services currently track `main`. Keep them unchanged while staging is tested.
- `render.staging.yaml` describes a separate Render staging API and static site. It is a proposed configuration; do not claim those services are live until they have been created and verified in Render.
- Promote reviewed changes to production only after staging checks pass and the deployment target is explicitly confirmed.

## Current development phase

The public frontend and API foundation are in development. The API currently provides health and status endpoints, request IDs, CORS controls and rate limiting. Customer authentication on the API, database-backed records, payments, domain registration and hosting provisioning are not yet active API capabilities.

Firebase client configuration is used only for browser Firebase services. Never put service-account private keys, Admin SDK credentials, provider secrets or payment credentials in browser code or Git.

## Security and service accuracy

- Firebase privileged operations and role assignment must use trusted server-side credentials.
- Firestore and Storage rules must be deployed and verified before relying on those services.
- Privileged API actions must be handled by a secure backend.
- Use authorised registrar and hosting-provider integrations.
- Do not claim that a domain is available until a registrar confirms it.
- Publish actual provider-backed prices and renewal terms before enabling checkout.
- Keep preview forms clearly labelled until message delivery and account services are connected.
- Do not claim any feature is operational until its real provider integration and end-to-end test have passed.
