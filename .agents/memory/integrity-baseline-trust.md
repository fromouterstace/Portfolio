---
name: Integrity baseline trust
description: How to keep the file-integrity baseline trust anchor outside workspace files.
---

Authenticate the file-integrity baseline with a Replit Secret instead of a
shared non-secret environment variable.

**Why:** Replit shared environment values are persisted in `.replit`, so using
one as an external digest anchor does not keep the trust value separate from
the workspace being monitored.

**How to apply:** Use the existing `SESSION_SECRET` only as an HMAC key; never
print it. Regenerate the baseline after intentional workspace edits or when
`SESSION_SECRET` rotates.
