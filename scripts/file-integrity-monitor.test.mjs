import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  compareSnapshots,
  createBaseline,
  notifyChanges,
  scanFiles,
  verifyBaselineSignature,
} from "./file-integrity-monitor.mjs";

test("baseline snapshots cover app files and the monitoring script", async () => {
  const root = await mkdtemp(join(tmpdir(), "integrity-baseline-"));
  try {
    await mkdir(join(root, "artifacts", "portfolio", "src"), {
      recursive: true,
    });
    await mkdir(join(root, "scripts"), { recursive: true });
    await writeFile(
      join(root, "artifacts", "portfolio", "src", "App.tsx"),
      "app",
    );
    await writeFile(
      join(root, "scripts", "file-integrity-monitor.mjs"),
      "monitor",
    );

    const result = await createBaseline(
      root,
      join(root, ".baseline.json"),
      "test-signing-key",
    );
    const snapshot = await scanFiles(root, join(root, ".baseline.json"));
    const signedBaseline = JSON.parse(
      await readFile(join(root, ".baseline.json"), "utf8"),
    );

    assert.equal(result.count, 2);
    assert.ok(snapshot["artifacts/portfolio/src/App.tsx"]);
    assert.ok(snapshot["scripts/file-integrity-monitor.mjs"]);
    assert.ok(!snapshot[".baseline.json"]);
    assert.equal(
      verifyBaselineSignature(signedBaseline, "test-signing-key"),
      true,
    );
    assert.equal(verifyBaselineSignature(signedBaseline, "wrong-key"), false);
    signedBaseline.entries["scripts/file-integrity-monitor.mjs"].sha256 =
      "tampered";
    assert.equal(
      verifyBaselineSignature(signedBaseline, "test-signing-key"),
      false,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("comparison detects content changes, missing files, and new files", () => {
  const expected = {
    "src/App.tsx": { sha256: "old", mode: 0o644 },
    "scripts/file-integrity-monitor.mjs": { sha256: "same", mode: 0o644 },
    "public/logo.svg": { sha256: "gone", mode: 0o644 },
  };
  const actual = {
    "src/App.tsx": { sha256: "new", mode: 0o644 },
    "scripts/file-integrity-monitor.mjs": { sha256: "same", mode: 0o644 },
    "src/New.tsx": { sha256: "added", mode: 0o644 },
  };

  assert.deepEqual(compareSnapshots(expected, actual), [
    { kind: "missing", path: "public/logo.svg" },
    { kind: "changed", path: "src/App.tsx" },
    { kind: "new", path: "src/New.tsx" },
  ]);
});

test("alerts report changes once and send a restoration when files match again", async () => {
  const sent = [];
  const deliver = async (_webhook, message) => sent.push(message);
  const changes = [
    { kind: "changed", path: "src/App.tsx" },
    { kind: "missing", path: "public/logo.svg" },
    { kind: "new", path: "src/New.tsx" },
  ];

  const now = () => "2026-12-29T19:52:00.000Z";
  const active = await notifyChanges("test", changes, new Map(), deliver, now);
  assert.equal(active.size, 3);
  assert.equal(sent.length, 1);
  assert.match(sent[0], /File integrity monitor · HIGH/);
  assert.match(sent[0], /Time \(UTC\): 2026-12-29T19:52:00\.000Z/);
  assert.match(sent[0], /Batch: 1\/1/);
  assert.match(sent[0], /Summary: new: 1, changed: 1, missing: 1/);
  assert.match(sent[0], /changed `src\/App.tsx`/);
  assert.match(sent[0], /missing `public\/logo.svg`/);
  assert.match(sent[0], /new file `src\/New.tsx`/);

  const unchanged = await notifyChanges("test", changes, active, deliver, now);
  assert.equal(unchanged.size, 3);
  assert.equal(sent.length, 1);

  const restored = await notifyChanges("test", [], unchanged, deliver, now);
  assert.equal(restored.size, 0);
  assert.equal(sent.length, 2);
  assert.match(sent[1], /File integrity monitor · INFO/);
  assert.match(sent[1], /Summary: restored: 3/);
  assert.match(sent[1], /File integrity restored/);
});

test("large alerts stay under Discord's content limit", async () => {
  const messages = [];
  const changes = Array.from({ length: 10 }, (_, index) => ({
    kind: "new",
    path: `assets/${index}-` + "x".repeat(400),
  }));

  await notifyChanges("test", changes, new Map(), async (_webhook, message) =>
    messages.push(message),
  );

  assert.ok(messages.length > 1);
  assert.ok(messages.every((message) => message.length <= 1_700));
  assert.ok(messages.every((message) => !message.includes("x".repeat(301))));
});

test("retries new alerts when Discord delivery fails", async () => {
  const changes = [{ kind: "new", path: "src/New.tsx" }];
  const failed = await notifyChanges("test", changes, new Map(), async () => {
    throw new Error("temporary delivery failure");
  });

  assert.equal(failed.size, 0);

  const sent = [];
  const retried = await notifyChanges(
    "test",
    changes,
    failed,
    async (_webhook, message) => sent.push(message),
  );
  assert.equal(retried.size, 1);
  assert.match(sent[0], /src\/New\.tsx/);
});

test("retries restoration alerts when Discord delivery fails", async () => {
  const path = "src/Restored.tsx";
  const active = new Map([[`changed:${path}`, { kind: "changed", path }]]);
  const failed = await notifyChanges("test", [], active, async () => {
    throw new Error("temporary delivery failure");
  });

  assert.deepEqual([...failed], [...active]);

  const sent = [];
  const restored = await notifyChanges(
    "test",
    [],
    failed,
    async (_webhook, message) => sent.push(message),
  );
  assert.equal(restored.size, 0);
  assert.match(sent[0], /File integrity restored/);
});

test("generated and local-secret paths are excluded from the scan", async () => {
  const root = await mkdtemp(join(tmpdir(), "integrity-ignored-"));
  try {
    await mkdir(join(root, "node_modules"), { recursive: true });
    await mkdir(join(root, "dist"), { recursive: true });
    await writeFile(join(root, "node_modules", "pkg.js"), "dependency");
    await writeFile(join(root, "dist", "bundle.js"), "built");
    await writeFile(join(root, ".env"), "SECRET=not-read");
    await writeFile(join(root, "src.ts"), "source");

    const snapshot = await scanFiles(root, join(root, ".baseline.json"));
    assert.deepEqual(Object.keys(snapshot), ["src.ts"]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
