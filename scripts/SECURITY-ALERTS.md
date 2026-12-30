# App, GitHub, and log alerts

## Application security and operational alerts

The API sends rate-limited alerts to `DISCORD_SECURITY_WEBHOOK` for detected
SQL-injection patterns and API 5xx responses. API 5xx responses also go to
`DISCORD_LOGS_WEBHOOK`. The log channel receives errors, not normal request
traffic. Alerts include severity, UTC time, environment, method, normalized
route, request ID, status and response time for API 5xx events, and a rule code
when relevant. They do not include request bodies, query values, cookies,
authorization headers, visitor IP addresses, or user-agent strings.

The SQL-injection checks look for a short list of high-confidence patterns.
They can miss attacks and can produce false positives; they are an alerting
signal, not a complete WAF or a request blocker. Similar events are deduplicated
and capped to limit alert floods.

The API adds `X-Frame-Options: DENY` and
`Content-Security-Policy: frame-ancestors 'none'`. The static portfolio gets
the same framing protection from the deployment response-header configuration.
Those static-site headers take effect after the next publish. A server cannot
reliably observe an attempted clickjacking attack in a visitor's browser, so
the protection is preventive rather than a browser-event alert.

The public portfolio is statically served. Its hosting layer does not expose
per-request access logs to this app, so this monitor does not claim to report
static-site 5xx or browser events.

## GitHub alerts

The workflow in `.github/workflows/github-alerts.yml` sends every completed
GitHub Actions run, including successful runs, every branch push, and new or
updated Dependabot pull requests to `DISCORD_GITHUB_WEBHOOK`. Pushes that edit
workflow definitions are marked `HIGH`.
Successful runs are marked `INFO`; failures and selected action-required
outcomes are marked `HIGH`; other conclusions use `NOTICE`. This produces more
Discord messages when a repository runs many workflows. The alert workflow
excludes its own run to prevent a notification loop.

Run alerts include the workflow, conclusion, branch, trigger, run number,
attempt, run ID, commit, timestamps, and GitHub run URL when provided.
Dependabot alerts include the action, PR number, title, source and base
branches, author, draft state, update time, and PR URL. Push alerts include the
branch, pusher, commit count, head commit, timestamp, compare URL, the subject
line of up to five commits, and changed workflow paths (up to eight).
Event-provided free text is sanitized and PR bodies are not forwarded.

For delivery, add a GitHub Actions repository secret named
`DISCORD_GITHUB_WEBHOOK` in **Settings → Secrets and variables → Actions**. Use
the Discord webhook directly in GitHub's secret form; never put it in the
repository or share it in chat. The existing Replit webhook secret is separate
and is not automatically available to GitHub Actions. After merging or pushing
this workflow, GitHub can deliver events that happen afterward.

GitHub Actions does not provide direct workflow triggers for Dependabot,
secret-scanning, or code-scanning alert changes. The current repository checks
show Dependabot alerts disabled, no current secret-scanning alerts, and code
scanning alert access unavailable. Those events therefore are not represented
as live alerts here. Enabling those GitHub security features or installing a
GitHub webhook receiver would require separate configuration.

## Verify locally

Run:

```sh
pnpm run test:security-alerts
pnpm run typecheck
```

The tests use mock webhook delivery and never contact Discord.
