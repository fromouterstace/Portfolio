import assert from "node:assert/strict";
import test from "node:test";
import {
  createAlertRateLimiter,
  createDiscordAlertReporter,
  findSqlInjectionIndicator,
  formatApiAlert,
} from "./discord-alerts.js";

test("flags common SQL injection indicators but leaves ordinary input alone", () => {
  assert.equal(
    findSqlInjectionIndicator(
      "/api/search?q=%27%20UNION%20SELECT%20password",
      {},
    ),
    "SQLI_UNION_SELECT",
  );
  assert.equal(
    findSqlInjectionIndicator("/api/search", { name: "x' OR 1=1 --" }),
    "SQLI_TAUTOLOGY",
  );
  assert.equal(
    findSqlInjectionIndicator("/api/search", { filter: "pg_sleep(5)" }),
    "SQLI_TIME_DELAY",
  );
  assert.equal(
    findSqlInjectionIndicator("/api/search?q=ordinary+phrase", {
      name: "Stacy",
    }),
    undefined,
  );
});

test("formats alerts without query strings or request contents", () => {
  const message = formatApiAlert("security", {
    type: "suspicious_request",
    method: "GET",
    route: "/api/search?q=secret-value",
    ruleCode: "SQLI_UNION_SELECT",
    requestId: "request-42",
  });

  assert.match(message, /API security event/);
  assert.match(message, /\/api\/search/);
  assert.doesNotMatch(message, /secret-value/);
  assert.doesNotMatch(message, /cookie|authorization|body=/i);
});

test("normalizes path parameters before including routes in an alert", () => {
  const message = formatApiAlert("security", {
    type: "api_5xx",
    method: "GET",
    route: "/api/users/private-customer-slug",
    statusCode: 500,
  });
  assert.match(message, /\/api\/users\/:segment/);
  assert.doesNotMatch(message, /private-customer-slug/);
});

test("sends a privacy-safe Discord webhook message to an allowed host", async () => {
  const calls: Array<{ url: URL; body: string }> = [];
  const reporter = createDiscordAlertReporter({
    getWebhook: () => "https://discord.com/api/webhooks/123/fake",
    fetcher: async (input, init) => {
      calls.push({ url: new URL(String(input)), body: String(init?.body) });
      return new Response(null, { status: 204 });
    },
    warn: () => assert.fail("unexpected delivery warning"),
  });

  await reporter("logs", {
    type: "api_5xx",
    method: "GET",
    route: "/api/private?token=do-not-forward",
    statusCode: 503,
    requestId: "req-7",
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url.hostname, "discord.com");
  const payload = JSON.parse(calls[0].body);
  assert.equal(payload.allowed_mentions.parse.length, 0);
  assert.match(payload.content, /Status: 503/);
  assert.doesNotMatch(payload.content, /do-not-forward/);
});

test("rejects non-Discord webhook destinations without sending", async () => {
  const warnings: string[] = [];
  let sent = false;
  const reporter = createDiscordAlertReporter({
    getWebhook: () =>
      "https://attacker.example/api/webhooks/not-a-discord-hook",
    fetcher: async () => {
      sent = true;
      return new Response(null, { status: 204 });
    },
    warn: (_channel, message) => warnings.push(message),
  });

  await reporter("security", { type: "api_5xx", statusCode: 500 });
  assert.equal(sent, false);
  assert.deepEqual(warnings, ["Discord security alert delivery failed."]);
});

test("deduplicates repeated events and caps channel-wide alert volume", () => {
  const limiter = createAlertRateLimiter({
    perKeyCooldownMs: 100,
    windowMs: 1_000,
    maxPerChannelPerWindow: 2,
  });
  assert.equal(limiter.allow("security", "same", 0).allowed, true);
  assert.equal(limiter.allow("security", "same", 1).allowed, false);
  assert.equal(limiter.allow("security", "different", 2).allowed, true);
  assert.equal(limiter.allow("security", "third", 3).allowed, false);
  assert.equal(limiter.allow("logs", "third", 3).allowed, true);
});
