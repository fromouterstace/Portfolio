import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const webhookHostnames = new Set(["discord.com", "discordapp.com"]);

function safeText(value, maxLength = 120) {
  return String(value ?? "unknown")
    .replace(/[\r\n`<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function safeGitHubUrl(value) {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.hostname === "github.com") {
      return url.href.slice(0, 250);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function repositoryName(event) {
  return safeText(event?.repository?.full_name, 100);
}

export function buildGitHubAlert(eventName, event) {
  const repository = repositoryName(event);
  if (eventName === "workflow_run") {
    const run = event?.workflow_run;
    const conclusion = safeText(run?.conclusion, 32);
    if (!run || conclusion === "success" || conclusion === "unknown")
      return null;
    const url = safeGitHubUrl(run.html_url);
    return [
      "GitHub Actions run failed",
      `Repository: ${repository}`,
      `Workflow: ${safeText(run.name)}`,
      `Conclusion: ${conclusion}`,
      `Branch: ${safeText(run.head_branch, 90)}`,
      url ? `Run: ${url}` : undefined,
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 1_700);
  }

  if (eventName === "pull_request") {
    const pullRequest = event?.pull_request;
    const action = event?.action;
    const headBranch = pullRequest?.head?.ref;
    if (
      !pullRequest ||
      !["opened", "reopened", "synchronize"].includes(action) ||
      typeof headBranch !== "string" ||
      !headBranch.startsWith("dependabot/")
    ) {
      return null;
    }
    const url = safeGitHubUrl(pullRequest.html_url);
    return [
      "Dependabot pull request",
      `Repository: ${repository}`,
      `Title: ${safeText(pullRequest.title)}`,
      `Branch: ${safeText(headBranch, 100)}`,
      url ? `Pull request: ${url}` : undefined,
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 1_700);
  }

  if (eventName === "push") {
    const changedPaths = new Set();
    for (const commit of Array.isArray(event?.commits) ? event.commits : []) {
      for (const key of ["added", "modified", "removed"]) {
        for (const path of Array.isArray(commit?.[key]) ? commit[key] : []) {
          if (
            typeof path === "string" &&
            path.startsWith(".github/workflows/")
          ) {
            changedPaths.add(path);
          }
        }
      }
    }
    if (!changedPaths.size) return null;
    const compareUrl = safeGitHubUrl(event?.compare);
    return [
      "GitHub Actions workflow files changed",
      `Repository: ${repository}`,
      `Branch: ${safeText(String(event?.ref ?? "").replace(/^refs\/heads\//, ""), 90)}`,
      `Changed workflow files: ${changedPaths.size}`,
      compareUrl ? `Compare: ${compareUrl}` : undefined,
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 1_700);
  }

  return null;
}

export async function sendGitHubEventAlert({
  eventName = process.env.GITHUB_EVENT_NAME,
  eventPath = process.env.GITHUB_EVENT_PATH,
  webhook = process.env.DISCORD_GITHUB_WEBHOOK,
  fetcher = fetch,
} = {}) {
  if (!eventName || !eventPath || !webhook) {
    throw new Error(
      "GitHub event name, event file, and Discord webhook must be configured.",
    );
  }
  let url;
  try {
    url = new URL(webhook);
  } catch {
    throw new Error("Discord webhook URL is invalid.");
  }
  if (
    url.protocol !== "https:" ||
    !webhookHostnames.has(url.hostname) ||
    !url.pathname.startsWith("/api/webhooks/")
  ) {
    throw new Error("Discord webhook must use an approved Discord HTTPS host.");
  }

  const event = JSON.parse(await readFile(eventPath, "utf8"));
  const content = buildGitHubAlert(eventName, event);
  if (!content) return { sent: false, reason: "event_not_actionable" };

  const response = await fetcher(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      content,
      allowed_mentions: { parse: [] },
    }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    throw new Error(
      `Discord rejected the alert with status ${response.status}.`,
    );
  }
  return { sent: true };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  sendGitHubEventAlert()
    .then((result) => {
      if (result.sent) console.log("GitHub alert sent.");
      else console.log("No actionable GitHub event; no alert sent.");
    })
    .catch((error) => {
      console.error(
        error instanceof Error ? error.message : "GitHub alert failed.",
      );
      process.exitCode = 1;
    });
}
