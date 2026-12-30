# Stacy Bradford Portfolio

A public portfolio for Stacy Bradford with supporting API, component-preview,
and monitoring services.

## Run & Operate

- Start the existing Replit workflows for the portfolio, API server, component preview, and file-integrity monitor.
- `pnpm run typecheck` — typecheck shared libraries, artifacts, and scripts.
- `pnpm run test:integrity` — test the file-integrity monitor.
- `pnpm run test:security-alerts` — test GitHub and API security alert logic.
- `pnpm --filter @workspace/api-server run build` — build the API server.
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API client and schema code.
- `pnpm --filter @workspace/db run push` — push development database schema changes; requires `DATABASE_URL`.
- Portfolio and component-preview Vite commands require both `PORT` and `BASE_PATH`.
- Alert credentials belong in Replit Secrets. GitHub Actions requires its own `DISCORD_GITHUB_WEBHOOK` repository secret.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Portfolio and component preview: React and Vite
- API: Express 5, Pino logging, and esbuild
- Shared API schemas: Zod; client generation: Orval
- Shared database package: PostgreSQL and Drizzle ORM

## Where things live

- `artifacts/portfolio/` — public portfolio and case-study UI.
- `artifacts/api-server/` — API app, health routes, logging, and security monitoring.
- `artifacts/mockup-sandbox/` — isolated design and component previews.
- `lib/api-spec/` — API contract and client-generation configuration.
- `lib/api-zod/` and `lib/api-client-react/` — shared API schemas and React client.
- `lib/db/` — database schema source and Drizzle commands.
- `scripts/` — integrity monitor, GitHub alert formatter, and their documentation.
- `attached_assets/` — portfolio media and image assets.

## Architecture decisions

- Artifacts use path-based routing: the portfolio is at `/`, the API at `/api`, and the component preview at `/__mockup`.
- The portfolio is built as a static site; the API is a separate Express service.
- The current API exposes health checks at `/` and `/api/healthz`; it does not require a database connection for these routes.
- Alert payloads omit request bodies, query values, cookies, authorization headers, and visitor IP addresses. See `scripts/SECURITY-ALERTS.md`.
- The file-integrity baseline is HMAC-signed with `SESSION_SECRET`; see `scripts/FILE-INTEGRITY.md` before refreshing it.

## Product

The portfolio presents work history, case studies, performance metrics,
testimonials, resume details, and contact links. The supporting services provide
API health checks, internal component previews, and security, GitHub, and
workspace-integrity alerts.

## User preferences

No additional project-specific preferences are documented.

## Gotchas

- Replit artifact workflows supply `PORT` and `BASE_PATH`; direct shell builds and Vite runs must set them explicitly.
- The API process requires `PORT`; its managed service listens on port 8080.
- Stop the file-integrity monitor before an intentional baseline refresh, review the change, then restart it. Do not refresh the baseline just to silence an alert.
- `DISCORD_GITHUB_WEBHOOK` must be configured in GitHub Actions; Replit Secrets are not automatically available to GitHub.
- `DATABASE_URL` is needed for database commands, not for the current health-check routes.

## Pointers

- `README.md` — setup, commands, workspace map, and alerting documentation links.
- `scripts/FILE-INTEGRITY.md` — baseline signing, monitor operation, and exclusions.
- `scripts/SECURITY-ALERTS.md` — alert behavior, privacy limits, and GitHub configuration.
- `artifacts/api-server/src/routes/health.ts` — API health response contract.
