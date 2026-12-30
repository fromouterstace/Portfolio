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

function optionalText(value, maxLength = 120) {
  if (value === undefined || value === null || value === "") return undefined;
  return safeText(value, maxLength);
}

function safeTimestamp(value) {
  if (typeof value !== "string") return undefined;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp)
    ? new Date(timestamp).toISOString()
    : undefined;
}

function safeCommit(value) {
  return typeof value === "string" && /^[a-f0-9]{7,40}$/i.test(value)
    ? value.slice(0, 12)
    : undefined;
}

function workflowSeverity(conclusion) {
  if (conclusion === "success") return "INFO";
  if (
    ["failure", "timed_out", "startup_failure", "action_required"].includes(
      conclusion,
    )
  ) {
    return "HIGH";
  }
  return "NOTICE";
}

function formatAlert(lines) {
  return lines.filter(Boolean).join("\n").slice(0, 1_700);
}

function workflowRunAlert(event, repository) {
  const run = event?.workflow_run;
  const conclusion = safeText(run?.conclusion, 32);
  if (!run) return null;

  const url = safeGitHubUrl(run.html_url);
  const runNumber = optionalText(run.run_number, 20);
  const attempt = optionalText(run.run_attempt, 20);
  const runId = optionalText(run.id, 32);
  const commit = safeCommit(run.head_sha);
  const startedAt = safeTimestamp(run.created_at);
  const updatedAt = safeTimestamp(run.updated_at);
  const outcome =
    conclusion === "success"
      ? "succeeded"
      : conclusion === "failure"
        ? "failed"
        : `ended with ${conclusion}`;
  const title = `GitHub Actions run ${outcome} · ${workflowSeverity(conclusion)}`;
  return formatAlert([
    title,
    `Repository: ${repository}`,
    `Workflow: ${safeText(run.name)}`,
    `Conclusion: ${conclusion}`,
    `Branch: ${safeText(run.head_branch, 90)}`,
    optionalText(run.event, 40)
      ? `Trigger: ${safeText(run.event, 40)}`
      : undefined,
    runNumber ? `Run number: #${runNumber}` : undefined,
    attempt ? `Attempt: ${attempt}` : undefined,
    runId ? `Run ID: ${runId}` : undefined,
    commit ? `Commit: ${commit}` : undefined,
    startedAt ? `Started (UTC): ${startedAt}` : undefined,
    updatedAt ? `Updated (UTC): ${updatedAt}` : undefined,
    url ? `Run: ${url}` : undefined,
  ]);
}

function dependabotPullRequestAlert(event, repository) {
  const pullRequest = event?.pull_request;
  const headBranch = pullRequest?.head?.ref;
  const supportedActions = ["opened", "reopened", "synchronize"];
  if (
    !pullRequest ||
    !supportedActions.includes(event?.action) ||
    typeof headBranch !== "string" ||
    !headBranch.startsWith("dependabot/")
  ) {
    return null;
  }

  const url = safeGitHubUrl(pullRequest.html_url);
  const action = safeText(event.action, 24);
  const author = optionalText(pullRequest.user?.login, 80);
  const baseBranch = optionalText(pullRequest.base?.ref, 90);
  const number = optionalText(pullRequest.number, 20);
  const updatedAt = safeTimestamp(pullRequest.updated_at);
  return formatAlert([
    "Dependabot pull request · INFO",
    `Repository: ${repository}`,
    `Action: ${action}`,
    number ? `Pull request: #${number}` : undefined,
    `Title: ${safeText(pullRequest.title)}`,
    `Branch: ${safeText(headBranch, 100)}${baseBranch ? ` → ${baseBranch}` : ""}`,
    author ? `Author: ${author}` : undefined,
    typeof pullRequest.draft === "boolean"
      ? `Draft: ${pullRequest.draft ? "yes" : "no"}`
      : undefined,
    updatedAt ? `Updated (UTC): ${updatedAt}` : undefined,
    url ? `Details: ${url}` : undefined,
  ]);
}

function changedWorkflowPaths(event) {
  const changedPaths = new Set();
  const commits = Array.isArray(event?.commits) ? event.commits : [];
  for (const commit of commits) {
    for (const key of ["added", "modified", "removed"]) {
      const paths = Array.isArray(commit?.[key]) ? commit[key] : [];
      for (const path of paths) {
        if (typeof path === "string" && path.startsWith(".github/workflows/")) {
          changedPaths.add(path);
        }
      }
    }
  }
  return changedPaths;
}

function commitSummaries(commits) {
  return commits.slice(-5).map((commit) => {
    const sha = safeCommit(commit?.id)?.slice(0, 7) ?? "unknown";
    const subject = String(commit?.message ?? "").split("\n")[0];
    return `• ${sha} ${safeText(subject, 100)}`;
  });
}

function pushAlert(event, repository) {
  const commits = Array.isArray(event?.commits) ? event.commits : [];
  const paths = [...changedWorkflowPaths(event)];
  const compareUrl = safeGitHubUrl(event?.compare);
  const branch = String(event?.ref ?? "").replace(/^refs\/heads\//, "");
  const pusher = optionalText(event?.pusher?.name, 80);
  const commit = safeCommit(event?.head_commit?.id);
  const occurredAt = safeTimestamp(event?.head_commit?.timestamp);
  const omittedPaths = paths.length - 8;
  return formatAlert([
    paths.length
      ? "GitHub push changed workflow files · HIGH"
      : "GitHub push · INFO",
    `Repository: ${repository}`,
    `Branch: ${safeText(branch, 90)}`,
    event?.deleted ? "Branch was deleted" : undefined,
    pusher ? `Pushed by: ${pusher}` : undefined,
    `Commits in push: ${commits.length}`,
    commit ? `Head commit: ${commit}` : undefined,
    occurredAt ? `Commit time (UTC): ${occurredAt}` : undefined,
    compareUrl ? `Compare: ${compareUrl}` : undefined,
    ...commitSummaries(commits),
    paths.length ? `Changed workflow files: ${paths.length}` : undefined,
    ...paths.slice(0, 8).map((path) => `• ${safeText(path, 180)}`),
    omittedPaths > 0
      ? `Additional workflow files not shown: ${omittedPaths}`
      : undefined,
  ]);
}

export function buildGitHubAlert(eventName, event) {
  const repository = repositoryName(event);
  switch (eventName) {
    case "workflow_run":
      return workflowRunAlert(event, repository);
    case "pull_request":
      return dependabotPullRequestAlert(event, repository);
    case "push":
      return pushAlert(event, repository);
    default:
      return null;
  }
}

function validateDiscordWebhook(webhook) {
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
  return url;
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
  const url = validateDiscordWebhook(webhook);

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
