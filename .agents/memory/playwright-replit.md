---
name: Playwright on Replit Nix
description: Chromium browser runtime dependencies for local smoke tests in this Nix-based workspace.
---

Playwright's Chromium download does not include the shared libraries needed to run the browser on the Replit Nix environment. Those system packages must be available in the workspace in addition to the downloaded browser.

**Why:** Chromium initially failed to launch because its runtime libraries were missing, even though Playwright had downloaded the browser successfully.

**How to apply:** When adding local Playwright smoke tests to this workspace, keep Chromium's runtime dependencies in Replit's Nix configuration. On Ubuntu GitHub runners, install them with Playwright's `install --with-deps` command.
