/**
 * Offline tests for the topic hub: which published articles belong to it, how
 * they are grouped, which ones each article links to, and when it may be shown.
 *
 *   npm run test:topic-hubs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { hubSections, hubMembers, seriesLinks, isHubLive } from "../src/lib/topic-hubs.ts";

const hub = {
  keyword: "AI scams",
  firstAid: "help",
  groups: [
    { id: "calls", heading: "Calls", slugs: ["voice", "police", "medicare"] },
    { id: "texts", heading: "Texts", slugs: ["texts"] },
    { id: "old", heading: "Earlier warnings", slugs: ["midterm", "cleo"] },
  ],
  otherHeading: "More guides",
};
const art = (slug, tags = []) => ({ slug, tags });
// Newest first, like the live list. "help", "medicare" and "texts" are not published yet.
const published = [art("unrelated"), art("police"), art("cleo"), art("voice"), art("midterm")];
const slugs = (list) => list.map((a) => a.slug);

test("only published members are listed, in the hub's order; empty groups disappear", () => {
  const sections = hubSections(hub, published);
  assert.deepEqual(sections.map((s) => s.id), ["calls", "old"]);
  assert.deepEqual(slugs(sections[0].articles), ["voice", "police"]);
  assert.deepEqual(slugs(sections[1].articles), ["midterm", "cleo"]);
});

test("a new article joins by the exact keyword, in any letter case, with no code change", () => {
  const sections = hubSections(hub, [...published, art("new-one", ["ai SCAMS"]), art("near-miss", ["AI scams veterans"])]);
  const other = sections.find((s) => s.id === "other");
  assert.equal(other.heading, "More guides");
  assert.deepEqual(slugs(other.articles), ["new-one"]);
  assert.ok(sections.indexOf(other) < sections.findIndex((s) => s.id === "old"), "new guides sit above the last, older group");
});

test("a listed article that also has the keyword appears once", () => {
  assert.deepEqual(slugs(hubMembers(hub, [art("voice", ["AI scams"])])), ["voice"]);
});

test("the first-aid article is a member and is listed first, outside the groups", () => {
  const all = [...published, art("help", ["AI scams"])];
  assert.equal(hubMembers(hub, all)[0].slug, "help");
  assert.ok(hubSections(hub, all).every((s) => !slugs(s.articles).includes("help")));
});

test("an article outside the hub gets no box", () => {
  assert.deepEqual(seriesLinks(hub, published, "unrelated"), []);
});

test("never links to itself, never repeats, at most three", () => {
  for (const a of hubMembers(hub, published)) {
    const links = slugs(seriesLinks(hub, published, a.slug));
    assert.ok(!links.includes(a.slug));
    assert.equal(new Set(links).size, links.length);
    assert.ok(links.length > 0 && links.length <= 3);
  }
});

test("every member is linked from at least one other member", () => {
  const many = [...published, art("help"), art("medicare"), art("texts"), art("n1", ["AI scams"]), art("n2", ["AI scams"])];
  for (const set of [published, many]) {
    const members = hubMembers(hub, set);
    const linked = new Set(members.flatMap((a) => slugs(seriesLinks(hub, set, a.slug))));
    assert.deepEqual(members.map((a) => a.slug).filter((s) => !linked.has(s)), []);
  }
});

test("once published, the first-aid article comes first in every other member's box", () => {
  const all = [...published, art("help")];
  for (const slug of ["voice", "police", "midterm", "cleo"]) assert.equal(seriesLinks(hub, all, slug)[0].slug, "help");
});

test("an article from the same group is preferred", () => {
  const all = [...published, art("help"), art("medicare")];
  assert.deepEqual(slugs(seriesLinks(hub, all, "voice")), ["help", "police", "medicare"]);
});

test("a lone member has nothing to link to", () => {
  assert.deepEqual(seriesLinks(hub, [art("voice")], "voice"), []);
});

test("the hub stays hidden until approved; a local preview needs an explicit switch", () => {
  assert.equal(isHubLive(false, {}), false);
  assert.equal(isHubLive(false, { NUVORA_HUB_PREVIEW: "true" }), false);
  assert.equal(isHubLive(false, { NUVORA_HUB_PREVIEW: "1" }), true);
  assert.equal(isHubLive(false, { NUVORA_HUB_PREVIEW: "1", CONTEXT: "production" }), false, "never in a production build");
  assert.equal(isHubLive(true, {}), true);
});

test("the real AI scams hub: no slug is listed twice", async () => {
  const { aiScamsHub } = await import("../src/content/hubs/ai-scams.ts");
  const all = [aiScamsHub.firstAid, ...aiScamsHub.groups.flatMap((g) => g.slugs)];
  assert.equal(new Set(all).size, all.length);
});
