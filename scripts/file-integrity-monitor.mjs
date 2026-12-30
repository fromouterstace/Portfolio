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

export async function scanFiles(root = workspaceRoot, manifest = baselinePath) {
  const absoluteRoot = resolve(root);
  const absoluteManifest = resolve(manifest);
  const files = {};

  async function visit(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
      if (entry.isFile() && ignoredFile(entry.name)) continue;

      const absolutePath = join(directory, entry.name);
      if (resolve(absolutePath) === absoluteManifest) continue;
      const relativePath = relative(absoluteRoot, absolutePath)
        .split(sep)
        .join("/");

      if (entry.isDirectory()) {
        await visit(absolutePath);
      } else if (entry.isFile() || entry.isSymbolicLink()) {
        const result = await fingerprint(absolutePath);
        if (result) files[relativePath] = result;
      }
    }
  }

  await visit(absoluteRoot);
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

async function loadTrustedBaseline(webhook) {
  let raw;
  try {
    raw = await readFile(baselinePath);
  } catch {
    await sendDiscord(
      webhook,
      "File integrity alert: baseline file is missing.",
    );
    throw new Error(
      "Integrity baseline is missing; regenerate it deliberately.",
    );
  }

  const signingKey = process.env[baselineKeyEnv];
  if (!signingKey) {
    await sendDiscord(
      webhook,
      `File integrity alert: ${baselineKeyEnv} is unavailable; monitoring did not start.`,
    );
    throw new Error(
      `${baselineKeyEnv} is required to verify the integrity baseline.`,
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(raw.toString("utf8"));
  } catch {
    await sendDiscord(
      webhook,
      "File integrity alert: baseline file is invalid JSON.",
    );
    throw new Error("Integrity baseline is not valid JSON.");
  }

  if (
    parsed?.version !== 1 ||
    !parsed.entries ||
    typeof parsed.entries !== "object" ||
    Array.isArray(parsed.entries) ||
    typeof parsed.signature !== "string" ||
    !/^[a-f0-9]{64}$/i.test(parsed.signature)
  ) {
    await sendDiscord(
      webhook,
      "File integrity alert: baseline format is invalid.",
    );
    throw new Error("Integrity baseline has an unsupported format.");
  }

  if (!verifyBaselineSignature(parsed, signingKey)) {
    await sendDiscord(
      webhook,
      "File integrity alert: baseline signature is invalid.",
    );
    throw new Error("Integrity baseline signature verification failed.");
  }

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

export async function notifyChanges(
  webhook,
  changes,
  previousIssues,
  deliver = sendDiscord,
) {
  const currentIssues = new Map();
  for (const change of changes) {
    const key = issueFingerprint(change);
    currentIssues.set(key, change);
  }

  const nextIssues = new Map();
  const notifications = [];
  for (const [key, issue] of currentIssues) {
    if (previousIssues.has(key)) {
      nextIssues.set(key, issue);
    } else {
      notifications.push({
        type: "new",
        issue,
        message: `File integrity alert: ${issueLabel(issue)} \`${safePath(issue.path)}\`.`,
      });
    }
  }
  for (const [key, issue] of previousIssues) {
    if (!currentIssues.has(key)) {
      notifications.push({
        type: "restored",
        issue,
        message: `File integrity restored: \`${safePath(issue.path)}\` matches the approved baseline again.`,
      });
    }
  }

  const batches = [];
  let batch = [];
  let batchLength = 0;
  for (const item of notifications) {
    if (batch.length && batchLength + item.message.length + 1 > 1_700) {
      batches.push(batch);
      batch = [];
      batchLength = 0;
    }
    batch.push(item);
    batchLength += item.message.length + 1;
  }
  if (batch.length) batches.push(batch);

  let notificationIndex = 0;
  for (const currentBatch of batches) {
    const index = notificationIndex;
    const currentEnd = index + currentBatch.length;
    notificationIndex = currentEnd;
    const message = currentBatch.map((item) => item.message).join("\n");
    try {
      await deliver(webhook, message);
      for (const item of currentBatch) {
        if (item.type === "new") {
          nextIssues.set(issueFingerprint(item.issue), item.issue);
        }
      }
    } catch (error) {
      console.error(
        "Could not send a file-integrity alert:",
        error instanceof Error ? error.message : "unknown error",
      );
      for (const item of currentBatch) {
        if (item.type === "restored") {
          nextIssues.set(issueFingerprint(item.issue), item.issue);
        }
      }
      for (const item of notifications.slice(currentEnd)) {
        if (item.type === "restored") {
          nextIssues.set(issueFingerprint(item.issue), item.issue);
        }
      }
      return nextIssues;
    }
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
  console.log(
    `File integrity monitor active: ${Object.keys(baseline.entries).length} files, polling every ${intervalMs} ms.`,
  );
  try {
    await sendDiscord(
      webhook,
      `File integrity monitor started: ${Object.keys(baseline.entries).length} files are covered.`,
    );
  } catch (error) {
    console.error(
      "Could not send the monitor-started message:",
      error instanceof Error ? error.message : "unknown error",
    );
  }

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
      const baselineDigestNow = await hashFile(baselinePath).catch(() => null);
      const baselineChanged = baselineDigestNow !== baseline.digest;
      if (baselineChanged && !baselineAlerted) {
        try {
          await sendDiscord(
            webhook,
            "File integrity alert: the baseline file changed or went missing while the monitor was running.",
          );
          baselineAlerted = true;
        } catch (error) {
          console.error(
            "Could not send a baseline integrity alert:",
            error instanceof Error ? error.message : "unknown error",
          );
        }
      } else if (!baselineChanged && baselineAlerted) {
        try {
          await sendDiscord(
            webhook,
            "File integrity restored: the baseline matches its trusted digest again.",
          );
          baselineAlerted = false;
        } catch (error) {
          console.error(
            "Could not send a baseline restoration message:",
            error instanceof Error ? error.message : "unknown error",
          );
        }
      }

      if (scanFailureAlerted) {
        try {
          await sendDiscord(
            webhook,
            "File integrity monitor recovered: workspace scans are working again.",
          );
          scanFailureAlerted = false;
        } catch (error) {
          console.error(
            "Could not send a scan-recovery message:",
            error instanceof Error ? error.message : "unknown error",
          );
        }
      }
      activeFileIssues = await notifyChanges(
        webhook,
        changes,
        activeFileIssues,
      );
    } catch (error) {
      console.error(
        "File integrity scan failed:",
        error instanceof Error ? error.message : "unknown error",
      );
      if (!scanFailureAlerted) {
        try {
          await sendDiscord(
            webhook,
            "File integrity alert: a workspace scan failed; check the monitor log.",
          );
          scanFailureAlerted = true;
        } catch {
          // Keep the process alive and retry the next scan.
        }
      }
    }

    if (!stopped) {
      await new Promise((resolvePromise) =>
        setTimeout(resolvePromise, intervalMs),
      );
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
