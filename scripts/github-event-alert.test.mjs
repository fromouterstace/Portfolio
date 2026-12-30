import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  buildGitHubAlert,
  sendGitHubEventAlert,
} from "./github-event-alert.mjs";

const repository = { full_name: "fromouterstace/FromOuterStace" };

test("formats failed and successful workflow run summaries", () => {
  const failed = buildGitHubAlert("workflow_run", {
    repository,
    workflow_run: {
      id: 77001,
      run_number: 42,
      run_attempt: 2,
      event: "push",
      conclusion: "failure",
      name: "Typecheck",
      head_branch: "main",
      head_sha: "abcdef1234567890",
      created_at: "2026-12-29T19:50:00Z",
      updated_at: "2026-12-29T19:52:00Z",
      html_url:
        "https://github.com/fromouterstace/FromOuterStace/actions/runs/42",
    },
  });
  assert.match(failed, /GitHub Actions run failed/);
  assert.match(failed, /Conclusion: failure/);
  assert.match(failed, /Run number: #42/);
  assert.match(failed, /Attempt: 2/);
  assert.match(failed, /Trigger: push/);
  assert.match(failed, /Commit: abcdef123456/);
  assert.match(failed, /Started \(UTC\): 2026-12-29T19:50:00\.000Z/);

  const success = buildGitHubAlert("workflow_run", {
    repository,
    workflow_run: {
      conclusion: "success",
      name: "Typecheck",
      head_branch: "main",
      run_number: 43,
    },
  });
  assert.match(success, /GitHub Actions run succeeded · INFO/);
  assert.match(success, /Conclusion: success/);
  assert.match(success, /Run number: #43/);
});

test("posts completed runs with other conclusions as notice or high severity", () => {
  const cancelled = buildGitHubAlert("workflow_run", {
    repository,
    workflow_run: {
      conclusion: "cancelled",
      name: "Deploy",
      head_branch: "main",
    },
  });
  assert.match(cancelled, /ended with cancelled · NOTICE/);

  const timedOut = buildGitHubAlert("workflow_run", {
    repository,
    workflow_run: {
      conclusion: "timed_out",
      name: "Deploy",
      head_branch: "main",
    },
  });
  assert.match(timedOut, /ended with timed_out · HIGH/);
});

test("alerts Dependabot pull requests without including arbitrary PR body text", () => {
  const alert = buildGitHubAlert("pull_request", {
    repository,
    action: "opened",
    pull_request: {
      number: 12,
      title: "Bump a package",
      body: "private issue details",
      user: { login: "dependabot[bot]" },
      head: { ref: "dependabot/npm_and_yarn/library-2.0" },
      base: { ref: "main" },
      draft: false,
      updated_at: "2026-12-29T19:52:00Z",
      html_url: "https://github.com/fromouterstace/FromOuterStace/pull/12",
    },
  });
  assert.match(alert, /Dependabot pull request/);
  assert.match(alert, /Action: opened/);
  assert.match(alert, /Pull request: #12/);
  assert.match(alert, /dependabot\[bot\]/);
  assert.match(alert, /→ main/);
  assert.match(alert, /Draft: no/);
  assert.match(alert, /Details: https:\/\/github.com/);
  assert.doesNotMatch(alert, /private issue details/);
  assert.equal(
    buildGitHubAlert("pull_request", {
      repository,
      action: "opened",
      pull_request: {
        title: "Regular PR",
        head: { ref: "feature/hello" },
      },
    }),
    null,
  );
});

test("alerts every push and raises severity for workflow edits", () => {
  const alert = buildGitHubAlert("push", {
    repository,
    ref: "refs/heads/main",
    compare: "https://github.com/fromouterstace/FromOuterStace/compare/a...b",
    head_commit: {
      id: "0123456789abcdef",
      timestamp: "2026-12-29T19:52:00Z",
    },
    commits: [
      {
        added: [".github/workflows/ci.yml"],
        modified: ["src/app.ts"],
        removed: [],
      },
    ],
  });
  assert.match(alert, /changed workflow files · HIGH/);
  assert.match(alert, /Changed workflow files: 1/);
  assert.match(alert, /Commits in push: 1/);
  assert.match(alert, /Head commit: 0123456789ab/);
  assert.match(alert, /Commit time \(UTC\): 2026-12-29T19:52:00\.000Z/);
  assert.match(alert, /• \.github\/workflows\/ci\.yml/);
  const ordinary = buildGitHubAlert("push", {
    repository,
    ref: "refs/heads/feature",
    pusher: { name: "stacy" },
    commits: [
      {
        id: "abcdef1234567890",
        message: "Update copy\n\nprivate detail",
        modified: ["src/app.ts"],
      },
    ],
  });
  assert.match(ordinary, /GitHub push · INFO/);
  assert.match(ordinary, /Branch: feature/);
  assert.match(ordinary, /Pushed by: stacy/);
  assert.match(ordinary, /• abcdef1 Update copy/);
  assert.doesNotMatch(ordinary, /private detail/);
});

test("sends successful run summaries and disables Discord mentions", async () => {
  const root = await mkdtemp(join(tmpdir(), "github-alert-"));
  try {
    const eventPath = join(root, "event.json");
    await writeFile(
      eventPath,
      JSON.stringify({
        repository,
        workflow_run: {
          conclusion: "success",
          name: "CI",
          head_branch: "main",
          run_number: 99,
          html_url:
            "https://github.com/fromouterstace/FromOuterStace/actions/runs/99",
          private_payload: "must not escape",
        },
      }),
    );
    let sentPayload;
    const result = await sendGitHubEventAlert({
      eventName: "workflow_run",
      eventPath,
      webhook: "https://discord.com/api/webhooks/123/test",
      fetcher: async (_url, init) => {
        sentPayload = JSON.parse(String(init.body));
        return new Response(null, { status: 204 });
      },
    });
    assert.deepEqual(result, { sent: true });
    assert.equal(sentPayload.allowed_mentions.parse.length, 0);
    assert.match(sentPayload.content, /GitHub Actions run succeeded · INFO/);
    assert.match(sentPayload.content, /Conclusion: success/);
    assert.match(sentPayload.content, /Run number: #99/);
    assert.doesNotMatch(sentPayload.content, /must not escape/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
