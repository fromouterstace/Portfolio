# File integrity monitoring

The monitor compares a deliberate SHA-256 baseline with the files in this
workspace, including source, configuration, static assets, shared libraries,
and `scripts/file-integrity-monitor.mjs`. It alerts the configured Discord
`DISCORD_ALERTS_WEBHOOK` when it finds a changed, missing, or new file. It also
checks executable permission bits and notices if the baseline file changes
while the monitor is running. Change alerts include UTC time, severity, batch
position, a count by change type, and the affected paths.

## Start it

The initial baseline is created from the current workspace and signed with the
existing `SESSION_SECRET`. Start the **File Integrity Monitor** workflow after
creating it. The workflow reads the existing `DISCORD_ALERTS_WEBHOOK` secret
and polls every 15 seconds by default.

```sh
pnpm run monitor:baseline
```

The first workflow start posts a confirmation to Discord. Never paste the
webhook URL into code or logs.

## Approve legitimate changes

When intentional edits are complete, stop the monitor workflow, review the
changes, run `pnpm run monitor:baseline`, and restart the workflow. Do not
refresh the baseline to silence an alert until you have reviewed the change.
If `SESSION_SECRET` is rotated, regenerate the baseline before restarting.

## Scope and limits

The monitor skips dependency installs, build outputs, caches, editor state,
uploaded attachment staging, screenshots, local `.env*` files, logs, and
private-key files. It does not read or send file contents; alerts include only
file paths and change types.

The baseline HMAC uses `SESSION_SECRET`, which is not stored in the workspace,
and the signed snapshot includes the monitor's own source file. This detects
ordinary changes to the baseline, source, or monitor. The monitor does not send
file contents. A monitor process cannot report if it is killed, the workspace is
unavailable, or Discord cannot be reached; this is an integrity alert for the
running Replit workspace, not a tamper-proof external security service.

Run the included checks with `pnpm run test:integrity`.
