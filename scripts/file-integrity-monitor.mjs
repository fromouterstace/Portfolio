import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  lstat,
  readFile,
  readdir,
  readlink,
  writeFile,
} from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptPath = fileURLToPath(import.meta.url);
export const workspaceRoot = resolve(dirname(scriptPath), "..");
export const baselinePath = join(
  workspaceRoot,
  ".file-integrity-baseline.json",
);
const baselineKeyEnv = "SESSION_SECRET";
const webhookEnv = "DISCORD_ALERTS_WEBHOOK";
const defaultIntervalMs = 15_000;
const ignoredDirectories = new Set([
  ".agents",
  ".cache",
  ".git",
  ".local",
  ".vite",
  "attached_assets",
  "build",
  "coverage",
  "dist",
  "generated-artifacts",
  "node_modules",
  "screenshots",
  "tmp",
]);
const ignoredFiles = [
  /^\.env(?:\.|$)/i,
  /\.tsbuildinfo$/i,
  /\.log(?:\.\d+)?$/i,
  /\.(?:pem|key|p12|pfx)$/i,
];

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function signBaseline(value, key) {
  return createHmac("sha256", key)
    .update("workspace-file-integrity-baseline:v1\0")
    .update(value)
    .digest("hex");
}

export function verifyBaselineSignature(parsed, signingKey) {
  if (
    typeof parsed?.signature !== "string" ||
    !/^[a-f0-9]{64}$/i.test(parsed.signature) ||
    !signingKey
  ) {
    return false;
  }
  const { signature, ...payload } = parsed;
  const expectedSignature = signBaseline(
    JSON.stringify(payload, null, 2),
    signingKey,
  );
  return timingSafeEqual(
    Buffer.from(signature, "hex"),
    Buffer.from(expectedSignature, "hex"),
  );
}

function ignoredFile(name) {
  return ignoredFiles.some((pattern) => pattern.test(name));
}

async function hashFile(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

async function fingerprint(path) {
  const stat = await lstat(path);
  const mode = stat.mode & 0o777;
  if (stat.isSymbolicLink()) {
    return { sha256: sha256("symlink:" + (await readlink(path))), mode };
  }
  if (!stat.isFile()) return null;
  return { sha256: await hashFile(path), mode };
}

function shouldCaptureEntry(entry) {
  if (entry.isDirectory()) return !ignoredDirectories.has(entry.name);
  if (entry.isFile()) return !ignoredFile(entry.name);
  return entry.isSymbolicLink();
}

async function captureEntry(entry, directory, root, manifest, files) {
  if (!shouldCaptureEntry(entry)) return;

  const absolutePath = join(directory, entry.name);
  if (resolve(absolutePath) === manifest) return;
  const relativePath = relative(root, absolutePath).split(sep).join("/");

  if (entry.isDirectory()) {
    await scanDirectory(absolutePath, root, manifest, files);
    return;
  }
  if (!entry.isFile() && !entry.isSymbolicLink()) return;

  const result = await fingerprint(absolutePath);
  if (result) files[relativePath] = result;
}

async function scanDirectory(directory, root, manifest, files) {
  const entries = await readdir(directory, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    await captureEntry(entry, directory, root, manifest, files);
  }
}

export async function scanFiles(root = workspaceRoot, manifest = baselinePath) {
  const absoluteRoot = resolve(root);
  const absoluteManifest = resolve(manifest);
  const files = {};

  await scanDirectory(absoluteRoot, absoluteRoot, absoluteManifest, files);
  return files;
}

export function compareSnapshots(expected, actual) {
  const changes = [];
  for (const path of Object.keys(expected).sort()) {
    if (!(path in actual)) {
      changes.push({ kind: "missing", path });
    } else if (
      expected[path].sha256 !== actual[path].sha256 ||
      expected[path].mode !== actual[path].mode
    ) {
      changes.push({ kind: "changed", path });
    }
  }
  for (const path of Object.keys(actual).sort()) {
    if (!(path in expected)) changes.push({ kind: "new", path });
  }
  return changes;
}

export async function createBaseline(
  root = workspaceRoot,
  manifest = baselinePath,
  signingKey = process.env[baselineKeyEnv],
) {
  if (!signingKey) {
    throw new Error(
      `${baselineKeyEnv} is required to sign the integrity baseline.`,
    );
  }
  const entries = await scanFiles(root, manifest);
  const payload = { version: 1, createdAt: new Date().toISOString(), entries };
  const canonicalPayload = JSON.stringify(payload, null, 2);
  const signature = signBaseline(canonicalPayload, signingKey);
  const contents = JSON.stringify({ ...payload, signature }, null, 2) + "\n";
  await writeFile(manifest, contents, { mode: 0o600 });
  return {
    count: Object.keys(entries).length,
    sha256: sha256(contents),
  };
}

async function sendDiscord(webhook, content) {
  const url = new URL(webhook);
  const validHost = ["discord.com", "discordapp.com"].includes(url.hostname);
  if (
    url.protocol !== "https:" ||
    !validHost ||
    !url.pathname.startsWith("/api/webhooks/")
  ) {
    throw new Error(`${webhookEnv} must be a Discord HTTPS webhook URL.`);
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Discord webhook returned HTTP ${response.status}.`);
  }
}

function safePath(path) {
  return path.replace(/[\r\n`]/g, "_").slice(0, 300);
}

function issueFingerprint(issue) {
  return issue.kind + ":" + issue.path;
}

function issueLabel(issue) {
  if (issue.kind === "missing") return "missing";
  if (issue.kind === "changed") return "changed";
  if (issue.kind === "new") return "new file";
  return issue.kind;
}

function classifyNotifications(changes, previousIssues) {
  const currentIssues = new Map(
    changes.map((issue) => [issueFingerprint(issue), issue]),
  );
  const nextIssues = new Map();
  const notifications = [];

  for (const [key, issue] of currentIssues) {
    if (previousIssues.has(key)) {
      nextIssues.set(key, issue);
      continue;
    }
    notifications.push({
      type: "new",
      issue,
      message: `File integrity alert: ${issueLabel(issue)} \`${safePath(issue.path)}\`.`,
    });
  }

  for (const [key, issue] of previousIssues) {
    if (currentIssues.has(key)) continue;
    notifications.push({
      type: "restored",
      issue,
      message: `File integrity restored: \`${safePath(issue.path)}\` matches the approved baseline again.`,
    });
  }

  return { nextIssues, notifications };
}

function batchNotifications(notifications, maxLength = 1_450) {
  const batches = [];
  let batch = [];
  let batchLength = 0;

  for (const item of notifications) {
    if (batch.length && batchLength + item.message.length + 1 > maxLength) {
      batches.push(batch);
      batch = [];
      batchLength = 0;
    }
    batch.push(item);
    batchLength += item.message.length + 1;
  }
  if (batch.length) batches.push(batch);
  return batches;
}

function summarizeNotifications(notifications) {
  const counts = { new: 0, changed: 0, missing: 0, restored: 0 };
  for (const item of notifications) {
    const kind = item.type === "restored" ? "restored" : item.issue.kind;
    if (Object.hasOwn(counts, kind)) counts[kind] += 1;
  }
  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([kind, count]) => `${kind}: ${count}`)
    .join(", ");
}

function formatNotificationBatch(notifications, index, total, occurredAt) {
  const hasActiveIssue = notifications.some((item) => item.type === "new");
  const severity = hasActiveIssue ? "HIGH" : "INFO";
  return [
    `File integrity monitor · ${severity}`,
    `Time (UTC): ${occurredAt}`,
    `Batch: ${index + 1}/${total}`,
    `Summary: ${summarizeNotifications(notifications)}`,
    ...notifications.map((item) => item.message),
  ]
    .join("\n")
    .slice(0, 1_700);
}

function addNewIssues(issues, notifications) {
  for (const item of notifications) {
    if (item.type === "new") {
      issues.set(issueFingerprint(item.issue), item.issue);
    }
  }
}

function retainUndeliveredRestorations(issues, notifications) {
  for (const item of notifications) {
    if (item.type === "restored") {
      issues.set(issueFingerprint(item.issue), item.issue);
    }
  }
}

async function readBaselineFile(webhook) {
  try {
    return await readFile(baselinePath);
  } catch {
    await sendDiscord(
      webhook,
      "File integrity alert: baseline file is missing.",
    );
    throw new Error(
      "Integrity baseline is missing; regenerate it deliberately.",
    );
  }
}

async function requireBaselineSigningKey(webhook) {
  const signingKey = process.env[baselineKeyEnv];
  if (signingKey) return signingKey;

  await sendDiscord(
    webhook,
    `File integrity alert: ${baselineKeyEnv} is unavailable; monitoring did not start.`,
  );
  throw new Error(
    `${baselineKeyEnv} is required to verify the integrity baseline.`,
  );
}

async function parseBaseline(raw, webhook) {
  try {
    return JSON.parse(raw.toString("utf8"));
  } catch {
    await sendDiscord(
      webhook,
      "File integrity alert: baseline file is invalid JSON.",
    );
    throw new Error("Integrity baseline is not valid JSON.");
  }
}

async function validateBaselineFormat(parsed, webhook) {
  const valid =
    parsed?.version === 1 &&
    parsed.entries &&
    typeof parsed.entries === "object" &&
    !Array.isArray(parsed.entries) &&
    typeof parsed.signature === "string" &&
    /^[a-f0-9]{64}$/i.test(parsed.signature);
  if (valid) return;

  await sendDiscord(
    webhook,
    "File integrity alert: baseline format is invalid.",
  );
  throw new Error("Integrity baseline has an unsupported format.");
}

async function verifyTrustedBaseline(parsed, signingKey, webhook) {
  if (verifyBaselineSignature(parsed, signingKey)) return;

  await sendDiscord(
    webhook,
    "File integrity alert: baseline signature is invalid.",
  );
  throw new Error("Integrity baseline signature verification failed.");
}

async function loadTrustedBaseline(webhook) {
  const raw = await readBaselineFile(webhook);
  const signingKey = await requireBaselineSigningKey(webhook);
  const parsed = await parseBaseline(raw, webhook);
  await validateBaselineFormat(parsed, webhook);
  await verifyTrustedBaseline(parsed, signingKey, webhook);

  return {
    entries: parsed.entries,
    digest: sha256(raw),
    createdAt: parsed.createdAt,
  };
}

function readInterval() {
  const value = Number.parseInt(
    process.env.FILE_INTEGRITY_INTERVAL_MS ?? "",
    10,
  );
  if (!Number.isFinite(value)) return defaultIntervalMs;
  return Math.min(300_000, Math.max(5_000, value));
}

function errorMessage(error) {
  return error instanceof Error ? error.message : "unknown error";
}

async function sendMonitorMessage(
  webhook,
  message,
  failureMessage,
  severity = "INFO",
) {
  const content = [
    `File integrity monitor · ${severity}`,
    `Time (UTC): ${new Date().toISOString()}`,
    message,
  ].join("\n");
  try {
    await sendDiscord(webhook, content);
    return true;
  } catch (error) {
    if (failureMessage) {
      console.error(failureMessage, errorMessage(error));
    }
    return false;
  }
}

async function updateBaselineAlert(webhook, baseline, wasAlerted) {
  const digest = await hashFile(baselinePath).catch(() => null);
  const isChanged = digest !== baseline.digest;
  if (isChanged === wasAlerted) return wasAlerted;

  const message = isChanged
    ? "File integrity alert: the baseline file changed or went missing while the monitor was running."
    : "File integrity restored: the baseline matches its trusted digest again.";
  const failureMessage = isChanged
    ? "Could not send a baseline integrity alert:"
    : "Could not send a baseline restoration message:";
  const sent = await sendMonitorMessage(
    webhook,
    message,
    failureMessage,
    isChanged ? "HIGH" : "INFO",
  );
  return sent ? isChanged : wasAlerted;
}

async function recoverScanAlert(webhook, wasAlerted) {
  if (!wasAlerted) return false;
  const sent = await sendMonitorMessage(
    webhook,
    "File integrity monitor recovered: workspace scans are working again.",
    "Could not send a scan-recovery message:",
  );
  return !sent;
}

async function reportScanFailure(webhook, error, wasAlerted) {
  console.error("File integrity scan failed:", errorMessage(error));
  if (wasAlerted) return true;
  return sendMonitorMessage(
    webhook,
    "File integrity alert: a workspace scan failed; check the monitor log.",
    undefined,
    "ERROR",
  );
}

function waitForNextScan(intervalMs) {
  return new Promise((resolvePromise) =>
    setTimeout(resolvePromise, intervalMs),
  );
}

export async function notifyChanges(
  webhook,
  changes,
  previousIssues,
  deliver = sendDiscord,
  now = () => new Date().toISOString(),
) {
  const { nextIssues, notifications } = classifyNotifications(
    changes,
    previousIssues,
  );
  let notificationIndex = 0;

  const batches = batchNotifications(notifications);
  const occurredAt = now();
  for (const [index, batch] of batches.entries()) {
    const notificationEnd = notificationIndex + batch.length;
    const message = formatNotificationBatch(
      batch,
      index,
      batches.length,
      occurredAt,
    );
    try {
      await deliver(webhook, message);
      addNewIssues(nextIssues, batch);
    } catch (error) {
      console.error(
        "Could not send a file-integrity alert:",
        error instanceof Error ? error.message : "unknown error",
      );
      retainUndeliveredRestorations(nextIssues, [
        ...batch,
        ...notifications.slice(notificationEnd),
      ]);
      return nextIssues;
    }
    notificationIndex = notificationEnd;
  }

  return nextIssues;
}

export async function runMonitor({
  webhook = process.env[webhookEnv],
  intervalMs = readInterval(),
  onScan = () => {},
} = {}) {
  if (!webhook) {
    throw new Error(`${webhookEnv} is not configured in this workflow.`);
  }
  const baseline = await loadTrustedBaseline(webhook);
  const fileCount = Object.keys(baseline.entries).length;
  console.log(
    `File integrity monitor active: ${fileCount} files, polling every ${intervalMs} ms.`,
  );
  await sendMonitorMessage(
    webhook,
    `File integrity monitor started: ${fileCount} files are covered.`,
    "Could not send the monitor-started message:",
  );

  let activeFileIssues = new Map();
  let baselineAlerted = false;
  let scanFailureAlerted = false;
  let stopped = false;
  const stop = () => {
    stopped = true;
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  while (!stopped) {
    try {
      const actual = await scanFiles();
      const changes = compareSnapshots(baseline.entries, actual);
      onScan(changes, actual);
      baselineAlerted = await updateBaselineAlert(
        webhook,
        baseline,
        baselineAlerted,
      );
      scanFailureAlerted = await recoverScanAlert(webhook, scanFailureAlerted);
      activeFileIssues = await notifyChanges(
        webhook,
        changes,
        activeFileIssues,
      );
    } catch (error) {
      scanFailureAlerted = await reportScanFailure(
        webhook,
        error,
        scanFailureAlerted,
      );
    }

    if (!stopped) {
      await waitForNextScan(intervalMs);
    }
  }
}

async function main() {
  if (process.argv.includes("--baseline")) {
    const result = await createBaseline();
    console.log(
      `Baseline created and signed for ${result.count} files using ${baselineKeyEnv}.`,
    );
    return;
  }
  await runMonitor();
}

const isMain =
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  main().catch((error) => {
    console.error(
      error instanceof Error ? error.message : "File monitor failed.",
    );
    process.exitCode = 1;
  });
}
