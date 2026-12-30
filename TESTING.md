# Testing standard

Tests prove business behavior, not implementation details. Before writing a
test, state the rule it protects in one sentence. Prefer an outcome a user or
operator can observe.

## Test shape

- Use Arrange–Act–Assert: create the smallest realistic fixture, perform one
  behavior, then check its result and the invariants that must remain true.
- Keep tests focused on one rule. If a test needs a second unrelated action,
  fixture, or external mock, split it.
- Keep unit tests free of filesystem, database, and network I/O. Stub one
  external boundary only when a unit cannot avoid it.
- Use deterministic data, fixed time, and seeded randomness. Do not depend on
  external services or public websites.
- Use production-shaped identifiers and the smallest fixture that can prove the
  rule. Avoid records that could not occur in the product.
- Cover risk, boundaries, and contracts rather than pursuing a line-coverage
  percentage. Include first/last, empty/single/multiple, and valid transition
  boundaries where they affect behavior.
- At service boundaries, check the promised input/output shape and important
  side effects. Assert operational signals when the business rule depends on
  them.
- When a defect is found, add a focused regression test that fails before the
  fix and remains in the suite.
- Keep failure messages specific enough to identify the broken business rule.

## Size limits

- Unit test: at most 50 lines, one behavior, one act, and up to three related
  assertions (including invariants).
- Integration test: at most 150 lines, one behavior across a boundary, and a
  small focused fixture.
- End-to-end scenario: at most 200 lines, with a user-visible outcome and only
  the minimum steps needed to prove it.

These are upper bounds, not targets. Extract shared fixture setup into helpers
when that makes each test easier to understand.

## Pull-request checks

`pnpm run typecheck` checks the workspace. `pnpm run test:unit` runs the
existing deterministic unit suites. `pnpm run test:smoke` builds production
artifacts, then exercises the API health routes and key portfolio interactions
in Chromium. Smoke tests use local services only; they do not require database
credentials or call third-party sites.
