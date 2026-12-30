# Stacy Bradford Portfolio

This workspace contains Stacy Bradford's public portfolio and the supporting
API, design-preview environment, and monitoring tools.

## Applications

| App               | Preview path | Purpose                                                                                        |
| ----------------- | ------------ | ---------------------------------------------------------------------------------------------- |
| Portfolio         | `/`          | Public portfolio, case studies, work history, metrics, testimonials, resume, and contact links |
| API server        | `/api`       | Express service with health checks and privacy-conscious security and operational alerts       |
| Component preview | `/__mockup`  | Isolated design sandbox for rendering component previews                                       |

The API health endpoints are `GET /` and `GET /api/healthz`.

## Repository map

- `artifacts/portfolio/` — React and Vite portfolio application.
- `artifacts/api-server/` — Express API, health routes, logging, and security monitoring.
- `artifacts/mockup-sandbox/` — Vite component-preview application.
- `lib/api-spec/` — API contract and generated-client configuration.
- `lib/api-zod/` — shared Zod API schemas.
- `lib/api-client-react/` — shared React Query API client.
- `lib/db/` — Drizzle database schema and development database commands.
- `scripts/` — file-integrity and GitHub event alert scripts and tests.
- `attached_assets/` — images and other assets used by the portfolio.

Portfolio copy and data live mainly in `artifacts/portfolio/src/`; global styles
are in `artifacts/portfolio/src/index.css`.

## Requirements

- Node.js 24
- pnpm

Install workspace dependencies with:

```sh
pnpm install --frozen-lockfile
```

## Run in Replit

Use the existing artifact workflows. Replit supplies each service's `PORT` and,
for Vite apps, `BASE_PATH`.

## Run from a shell

Set the artifact environment explicitly when starting a Vite service:

```sh
PORT=21113 BASE_PATH=/ pnpm --filter @workspace/portfolio run dev
PORT=8080 pnpm --filter @workspace/api-server run dev
PORT=8081 BASE_PATH=/__mockup pnpm --filter @workspace/mockup-sandbox run dev
```

The API `dev` command builds the server before starting it. The file-integrity
monitor is managed by its own Replit workflow; its setup and safe baseline
refresh procedure are documented in [scripts/FILE-INTEGRITY.md](scripts/FILE-INTEGRITY.md).

## Checks and builds

```sh
pnpm run typecheck
pnpm run test:integrity
pnpm run test:security-alerts
pnpm --filter @workspace/api-server run build
```

Vite builds require the same environment as their dev servers:

```sh
PORT=21113 BASE_PATH=/ pnpm --filter @workspace/portfolio run build
PORT=8081 BASE_PATH=/__mockup pnpm --filter @workspace/mockup-sandbox run build
```

## Configuration and alerting

Store credentials in Replit Secrets, not in source files. The file monitor uses
`SESSION_SECRET` to sign its baseline and `DISCORD_ALERTS_WEBHOOK` for alerts.
The API uses `DISCORD_SECURITY_WEBHOOK` and `DISCORD_LOGS_WEBHOOK`. GitHub
Actions uses a separate repository secret named `DISCORD_GITHUB_WEBHOOK`.

See [scripts/FILE-INTEGRITY.md](scripts/FILE-INTEGRITY.md) for monitor setup and
[scripts/SECURITY-ALERTS.md](scripts/SECURITY-ALERTS.md) for API and GitHub alert
scope, privacy limits, and configuration.

`DATABASE_URL` is needed for development database commands such as
`pnpm --filter @workspace/db run push`; it is not required for the current
health-check routes.
