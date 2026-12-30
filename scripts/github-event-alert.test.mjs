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

test("alerts failed workflow runs and skips successful runs", () => {
  const failed = buildGitHubAlert("workflow_run", {
    repository,
    workflow_run: {
      conclusion: "failure",
      name: "Typecheck",
      head_branch: "main",
      html_url:
        "https://github.com/fromouterstace/FromOuterStace/actions/runs/42",
    },
  });
  assert.match(failed, /GitHub Actions run failed/);
  assert.match(failed, /Conclusion: failure/);
  assert.equal(
    buildGitHubAlert("workflow_run", {
      repository,
      workflow_run: { conclusion: "success" },
    }),
    null,
  );
});

test("alerts Dependabot pull requests without including arbitrary PR body text", () => {
  const alert = buildGitHubAlert("pull_request", {
    repository,
    action: "opened",
    pull_request: {
      title: "Bump a package",
      body: "private issue details",
      head: { ref: "dependabot/npm_and_yarn/library-2.0" },
      html_url: "https://github.com/fromouterstace/FromOuterStace/pull/12",
    },
  });
  assert.match(alert, /Dependabot pull request/);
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

test("alerts edits to workflow definitions but not other file changes", () => {
  const alert = buildGitHubAlert("push", {
    repository,
    ref: "refs/heads/main",
    compare: "https://github.com/fromouterstace/FromOuterStace/compare/a...b",
    commits: [
      {
        added: [".github/workflows/ci.yml"],
        modified: ["src/app.ts"],
        removed: [],
      },
    ],
  });
  assert.match(alert, /workflow files changed/);
  assert.match(alert, /Changed workflow files: 1/);
  assert.equal(
    buildGitHubAlert("push", {
      repository,
      commits: [{ added: ["src/app.ts"], modified: [], removed: [] }],
    }),
    null,
  );
});

test("sends only formatted alert fields and disables Discord mentions", async () => {
  const root = await mkdtemp(join(tmpdir(), "github-alert-"));
  try {
    const eventPath = join(root, "event.json");
    await writeFile(
      eventPath,
      JSON.stringify({
        repository,
        workflow_run: {
          conclusion: "failure",
          name: "CI",
          head_branch: "main",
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
    assert.match(sentPayload.content, /Conclusion: failure/);
    assert.doesNotMatch(sentPayload.content, /must not escape/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
