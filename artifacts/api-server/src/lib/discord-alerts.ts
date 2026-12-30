import { logger } from "./logger.js";

export type AlertChannel = "security" | "logs";

export type ApiAlert = {
  type: string;
  method?: string;
  route?: string;
  statusCode?: number;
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

  let remaining = 8_192;
  let visited = 0;
  function collect(value: unknown, depth: number): void {
    if (remaining <= 0 || visited++ > 100 || depth > 5) return;
    if (typeof value === "string") {
      const part = value.slice(0, remaining);
      chunks.push(part);
      remaining -= part.length;
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) collect(item, depth + 1);
      return;
    }
    if (value && typeof value === "object") {
      for (const item of Object.values(value as Record<string, unknown>)) {
        collect(item, depth + 1);
      }
    }
  }
  collect(body, 0);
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

  return {
    allow(
      channel: AlertChannel,
      key: string,
      now = Date.now(),
    ): { allowed: boolean; suppressed: number } {
      const channelKey = channel + ":" + key;
      const prior = recent.get(channelKey);
      if (prior && now - prior.lastSentAt < perKeyCooldownMs) {
        prior.suppressed += 1;
        return { allowed: false, suppressed: 0 };
      }

      let window = windows.get(channel);
      if (!window || now - window.startedAt >= windowMs) {
        window = {
          startedAt: now,
          sent: 0,
          suppressed: window?.suppressed ?? 0,
        };
        windows.set(channel, window);
      }
      if (window.sent >= maxPerChannelPerWindow) {
        window.suppressed += 1;
        return { allowed: false, suppressed: 0 };
      }

      window.sent += 1;
      const suppressed = (prior?.suppressed ?? 0) + window.suppressed;
      window.suppressed = 0;
      recent.set(channelKey, { lastSentAt: now, suppressed: 0 });
      for (const [itemKey, item] of recent) {
        if (now - item.lastSentAt > perKeyCooldownMs * 2)
          recent.delete(itemKey);
      }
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
  const lines = [
    title,
    `Event: ${safeLabel(alert.type)}`,
    `Method: ${safeLabel(alert.method, 10)}`,
    `Route: \`${normalizeRoute(alert.route ?? "unknown")}\``,
  ];
  if (alert.statusCode !== undefined) lines.push(`Status: ${alert.statusCode}`);
  if (alert.ruleCode) lines.push(`Rule: ${safeLabel(alert.ruleCode)}`);
  if (alert.requestId)
    lines.push(`Request ID: ${safeLabel(alert.requestId, 48)}`);
  if (suppressed) lines.push(`Similar alerts suppressed: ${suppressed}`);
  return lines.join("\n").slice(0, 1_800);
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
      if (!missingWebhookWarnings.has(channel)) {
        missingWebhookWarnings.add(channel);
        warn(channel, `Discord ${channel} webhook is not configured.`);
      }
      return;
    }

    const key = [
      alert.type,
      alert.method ?? "",
      normalizeRoute(alert.route ?? "unknown"),
      alert.ruleCode ?? "",
      alert.statusCode ?? "",
    ].join("|");
    const decision = limiter.allow(channel, key, now());
    if (!decision.allowed) return;

    try {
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
          content: formatApiAlert(channel, alert, decision.suppressed),
          allowed_mentions: { parse: [] },
        }),
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error("webhook rejected the alert");
    } catch {
      warn(channel, `Discord ${channel} alert delivery failed.`);
    }
  };
}

export const reportDiscordAlert = createDiscordAlertReporter();
