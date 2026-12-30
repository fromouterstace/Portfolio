# File integrity monitoring

The monitor compares a deliberate SHA-256 baseline with the files in this
workspace, including source, configuration, static assets, shared libraries,
and `scripts/file-integrity-monitor.mjs`. It alerts the configured Discord
`DISCORD_ALERTS_WEBHOOK` when it finds a changed, missing, or new file. It also
checks executable permission bits and notices if the baseline file changes
while the monitor is running.

## Start it

The initial baseline is created from the current workspace. Set the printed
digest as the shared, non-secret environment variable
`FILE_INTEGRITY_BASELINE_SHA256`. Then start the **File Integrity Monitor**
workflow. The workflow reads the existing `DISCORD_ALERTS_WEBHOOK` secret and
polls every 15 seconds by default.

```sh
pnpm run monitor:baseline
```

The first workflow start posts a confirmation to Discord. Never paste the
webhook URL into code or logs.

## Approve legitimate changes

When intentional edits are complete, stop the monitor workflow, review the
changes, run `pnpm run monitor:baseline`, update the shared
`FILE_INTEGRITY_BASELINE_SHA256` value to the newly printed digest, and restart
the workflow. Do not refresh the baseline to silence an alert until you have
reviewed the change.

## Scope and limits

The monitor skips dependency installs, build outputs, caches, editor state,
uploaded attachment staging, screenshots, local `.env*` files, logs, and
private-key files. It does not read or send file contents; alerts include only
file paths and change types.

The baseline digest is anchored outside the workspace in the shared Replit
environment, and the baseline includes the monitor's own source file. This
detects ordinary changes to the baseline, source, or monitor. A monitor process
cannot report if it is killed, the workspace is unavailable, or Discord cannot
be reached; this is an integrity alert for the running Replit workspace, not a
tamper-proof external security service.

Run the included checks with `pnpm run test:integrity`.
