import { logger } from "./logger.js";

export type AlertChannel = "security" | "logs";

export type ApiAlert = {
  type: string;
  severity?: string;
  occurredAt?: string;
  environment?: string;
  method?: string;
  route?: string;
  statusCode?: number;
  durationMs?: number;
  requestId?: string;
  ruleCode?: string;
};

const webhookEnv: Record<AlertChannel, string> = {
  security: "DISCORD_SECURITY_WEBHOOK",
  logs: "DISCORD_LOGS_WEBHOOK",
};
const discordHosts = new Set(["discord.com", "discordapp.com"]);
const publicRouteSegments = new Set([
  "api",
  "health",
  "healthz",
  "status",
  "auth",
  "login",
  "logout",
  "search",
  "users",
  "user",
  "sessions",
  "session",
  "events",
  "alerts",
  "integrations",
  "settings",
  "projects",
  "files",
  "comments",
  "posts",
  "products",
  "orders",
  "reports",
  "metrics",
  "v1",
  "v2",
]);

export function normalizeRoute(route: string): string {
  const path = route.split("?")[0].replace(/[\r\n`<>]/g, "_");
  const segments = path.split("/").filter(Boolean);
  if (!segments.length) return "/";
  return (
    "/" +
    segments
      .map((segment) => {
        const normalized = segment.toLowerCase();
        return publicRouteSegments.has(normalized) ? normalized : ":segment";
      })
      .join("/")
  ).slice(0, 120);
}

function safeLabel(value: string | undefined, maxLength = 72): string {
  return (value ?? "unknown").replace(/[\r\n`<>]/g, "_").slice(0, maxLength);
}

function safeTimestamp(value: string | undefined): string {
  if (!value) return "unknown";
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp)
    ? new Date(timestamp).toISOString()
    : "unknown";
}

function nestedValues(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") {
    return Object.values(value as Record<string, unknown>);
  }
  return [];
}

function collectInspectableStrings(value: unknown): string[] {
  const chunks: string[] = [];
  const pending = [{ value, depth: 0 }];
  let remaining = 8_192;
  let visited = 0;

  while (pending.length && remaining > 0) {
    const current = pending.pop();
    if (!current || visited++ > 100 || current.depth > 5) continue;

    if (typeof current.value === "string") {
      const part = current.value.slice(0, remaining);
      chunks.push(part);
      remaining -= part.length;
      continue;
    }

    const children = nestedValues(current.value);
    for (let index = children.length - 1; index >= 0; index--) {
      pending.push({ value: children[index], depth: current.depth + 1 });
    }
  }
  return chunks;
}

export function findSqlInjectionIndicator(
  requestTarget: string,
  body: unknown,
): string | undefined {
  const patterns: [string, RegExp][] = [
    ["SQLI_UNION_SELECT", /\bunion(?:\s+all)?\s+select\b/i],
    [
      "SQLI_TAUTOLOGY",
      /(?:'|")?\s*(?:or|and)\s+(?:'|")?\d+(?:'|")?\s*=\s*(?:'|")?\d+/i,
    ],
    ["SQLI_TIME_DELAY", /\b(?:sleep|pg_sleep|benchmark)\s*\(/i],
    ["SQLI_SCHEMA_ENUMERATION", /\binformation_schema\b/i],
    [
      "SQLI_STACKED_STATEMENT",
      /(?:'|")\s*;\s*(?:drop|delete|update|insert|alter)\b/i,
    ],
  ];
  const chunks: string[] = [];
  const queryIndex = requestTarget.indexOf("?");
  const rawQuery =
    queryIndex >= 0
      ? requestTarget.slice(queryIndex + 1, queryIndex + 4_097)
      : "";
  chunks.push(rawQuery);
  try {
    chunks.push(decodeURIComponent(rawQuery.replace(/\+/g, " ")));
  } catch {
    // Keep the raw query when it contains malformed percent-encoding.
  }

  chunks.push(...collectInspectableStrings(body));
  const inspected = chunks.join("\n");
  return patterns.find(([, pattern]) => pattern.test(inspected))?.[0];
}

export function createAlertRateLimiter({
  perKeyCooldownMs = 5 * 60_000,
  windowMs = 60_000,
  maxPerChannelPerWindow = 10,
}: {
  perKeyCooldownMs?: number;
  windowMs?: number;
  maxPerChannelPerWindow?: number;
} = {}) {
  const recent = new Map<string, { lastSentAt: number; suppressed: number }>();
  const windows = new Map<
    AlertChannel,
    { startedAt: number; sent: number; suppressed: number }
  >();

  function cooldownDecision(channelKey: string, now: number) {
    const prior = recent.get(channelKey);
    if (!prior || now - prior.lastSentAt >= perKeyCooldownMs) {
      return { blocked: false, prior };
    }
    prior.suppressed += 1;
    return { blocked: true, prior };
  }

  function activeWindow(channel: AlertChannel, now: number) {
    let window = windows.get(channel);
    if (!window || now - window.startedAt >= windowMs) {
      window = {
        startedAt: now,
        sent: 0,
        suppressed: window?.suppressed ?? 0,
      };
      windows.set(channel, window);
    }
    return window;
  }

  function pruneRecentAlerts(now: number) {
    for (const [itemKey, item] of recent) {
      if (now - item.lastSentAt > perKeyCooldownMs * 2) {
        recent.delete(itemKey);
      }
    }
  }

  return {
    allow(
      channel: AlertChannel,
      key: string,
      now = Date.now(),
    ): { allowed: boolean; suppressed: number } {
      const channelKey = channel + ":" + key;
      const cooldown = cooldownDecision(channelKey, now);
      if (cooldown.blocked) {
        return { allowed: false, suppressed: 0 };
      }

      const window = activeWindow(channel, now);
      if (window.sent >= maxPerChannelPerWindow) {
        window.suppressed += 1;
        return { allowed: false, suppressed: 0 };
      }

      window.sent += 1;
      const suppressed = (cooldown.prior?.suppressed ?? 0) + window.suppressed;
      window.suppressed = 0;
      recent.set(channelKey, { lastSentAt: now, suppressed: 0 });
      pruneRecentAlerts(now);
      return { allowed: true, suppressed };
    },
  };
}

export function formatApiAlert(
  channel: AlertChannel,
  alert: ApiAlert,
  suppressed = 0,
): string {
  const title = channel === "security" ? "API security event" : "API log alert";
  const severity = safeLabel(
    alert.severity ?? (channel === "security" ? "NOTICE" : "ERROR"),
    16,
  ).toUpperCase();
  const lines = [
    `${title} · ${severity}`,
    `Event: ${safeLabel(alert.type)}`,
    `Time (UTC): ${safeTimestamp(alert.occurredAt)}`,
    `Environment: ${safeLabel(alert.environment, 32)}`,
    `Method: ${safeLabel(alert.method, 10)}`,
    `Route: \`${normalizeRoute(alert.route ?? "unknown")}\``,
  ];
  if (alert.statusCode !== undefined) lines.push(`Status: ${alert.statusCode}`);
  if (Number.isFinite(alert.durationMs) && alert.durationMs! >= 0) {
    lines.push(`Response time: ${Math.round(alert.durationMs!)} ms`);
  }
  if (alert.ruleCode) lines.push(`Rule: ${safeLabel(alert.ruleCode)}`);
  if (alert.requestId)
    lines.push(`Request ID: ${safeLabel(alert.requestId, 48)}`);
  if (suppressed) lines.push(`Similar alerts suppressed: ${suppressed}`);
  return lines.join("\n").slice(0, 1_800);
}

function warnForMissingWebhook(
  channel: AlertChannel,
  warnedChannels: Set<AlertChannel>,
  warn: (channel: AlertChannel, message: string) => void,
): void {
  if (warnedChannels.has(channel)) return;
  warnedChannels.add(channel);
  warn(channel, `Discord ${channel} webhook is not configured.`);
}

function alertRateLimitKey(alert: ApiAlert): string {
  return [
    alert.type,
    alert.method ?? "",
    normalizeRoute(alert.route ?? "unknown"),
    alert.ruleCode ?? "",
    alert.statusCode ?? "",
  ].join("|");
}

async function deliverDiscordAlert(
  webhook: string,
  content: string,
  fetcher: typeof fetch,
): Promise<void> {
  const url = new URL(webhook);
  if (
    url.protocol !== "https:" ||
    !discordHosts.has(url.hostname) ||
    !url.pathname.startsWith("/api/webhooks/")
  ) {
    throw new Error("invalid webhook destination");
  }

  const response = await fetcher(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      content,
      allowed_mentions: { parse: [] },
    }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error("webhook rejected the alert");
}

export function createDiscordAlertReporter({
  getWebhook = (channel: AlertChannel) => process.env[webhookEnv[channel]],
  fetcher = fetch,
  warn = (channel: AlertChannel, message: string) =>
    logger.warn({ channel }, message),
  now = Date.now,
  limiter = createAlertRateLimiter(),
}: {
  getWebhook?: (channel: AlertChannel) => string | undefined;
  fetcher?: typeof fetch;
  warn?: (channel: AlertChannel, message: string) => void;
  now?: () => number;
  limiter?: ReturnType<typeof createAlertRateLimiter>;
} = {}) {
  const missingWebhookWarnings = new Set<AlertChannel>();
  return async (channel: AlertChannel, alert: ApiAlert): Promise<void> => {
    const webhook = getWebhook(channel);
    if (!webhook) {
      warnForMissingWebhook(channel, missingWebhookWarnings, warn);
      return;
    }

    const decision = limiter.allow(channel, alertRateLimitKey(alert), now());
    if (!decision.allowed) return;

    try {
      await deliverDiscordAlert(
        webhook,
        formatApiAlert(channel, alert, decision.suppressed),
        fetcher,
      );
    } catch {
      warn(channel, `Discord ${channel} alert delivery failed.`);
    }
  };
}

export const reportDiscordAlert = createDiscordAlertReporter();
