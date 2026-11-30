/**
 * Offline tests for the production-build content snapshot.
 *
 * A production build has no Blobs access of its own, so it used to fall back to
 * the empty local-dev store and ship listing pages, sitemap and feed with no
 * articles. The build plugin now saves the published records first, and the
 * build refuses to continue without them.
 *
 *   npm run test:build-snapshot
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isProductionBuild, readBuildSnapshot } from "../src/lib/editorial/build-snapshot.ts";
import { takeSnapshot } from "../plugins/editorial-snapshot/snapshot.mjs";

const fakeStore = (entries) => ({ get: async (key) => entries[key] ?? null });
const rec = (id, status = "published") => ({ id, slug: `s-${id}`, publish_status: status });

test("only next build with CONTEXT=production is a production build", () => {
  assert.equal(isProductionBuild({ NEXT_PHASE: "phase-production-build", CONTEXT: "production" }), true);
  assert.equal(isProductionBuild({ NEXT_PHASE: "phase-production-build", CONTEXT: "deploy-preview" }), false);
  assert.equal(isProductionBuild({ NEXT_PHASE: "phase-production-build" }), false);
  assert.equal(isProductionBuild({ CONTEXT: "production" }), false, "the runtime must read the live store");
});

test("snapshot holds published records only — drafts never reach the build", async () => {
  const store = fakeStore({
    "index/published": { ids: ["a", "b"] },
    "record/a": rec("a"),
    "record/b": rec("b", "draft"),
  });
  assert.deepEqual((await takeSnapshot(store)).map((r) => r.id), ["a"]);
});

test("no published index → throws", async () => {
  await assert.rejects(takeSnapshot(fakeStore({})), /index/);
});

test("zero published records → throws instead of building an empty site", async () => {
  await assert.rejects(takeSnapshot(fakeStore({ "index/published": { ids: [] } })), /no published/);
});

test("an indexed record that cannot be read → throws", async () => {
  await assert.rejects(takeSnapshot(fakeStore({ "index/published": { ids: ["gone"] } })), /gone/);
});

test("the build reads what the plugin wrote", async () => {
  const file = join(await mkdtemp(join(tmpdir(), "snap-")), "s.json");
  await writeFile(file, JSON.stringify({ records: [rec("a")] }));
  assert.deepEqual((await readBuildSnapshot(file)).map((r) => r.id), ["a"]);
});

test("missing, empty or corrupt snapshot fails the build", async () => {
  const dir = await mkdtemp(join(tmpdir(), "snap-"));
  await assert.rejects(readBuildSnapshot(join(dir, "absent.json")), /snapshot/);
  await writeFile(join(dir, "empty.json"), JSON.stringify({ records: [] }));
  await assert.rejects(readBuildSnapshot(join(dir, "empty.json")), /snapshot/);
  await writeFile(join(dir, "bad.json"), "{");
  await assert.rejects(readBuildSnapshot(join(dir, "bad.json")), /snapshot/);
});
