/**
 * Offline tests for the news sitemap and the empty-section indexing rule.
 *
 *   npm run test:seo-basics
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildNewsSitemap } from "../src/lib/news-sitemap.ts";
import { sectionHasContent } from "../src/lib/section-content.ts";

const now = new Date("2026-11-30T12:00:00Z");
const item = (slug, publishedAt, title = slug) => ({ url: `https://nuvora-news.com/articles/${slug}`, title, publishedAt });

test("only stories from the last 48 hours are listed", () => {
  const xml = buildNewsSitemap(
    [item("fresh", "2026-11-29T14:00:00Z"), item("edge-in", "2026-11-28T12:30:00Z"), item("old", "2026-11-28T11:00:00Z"), item("future", "2026-12-01T00:00:00Z")],
    "NUVORA",
    now,
  );
  assert.match(xml, /articles\/fresh</);
  assert.match(xml, /articles\/edge-in</);
  assert.doesNotMatch(xml, /articles\/old</);
  assert.doesNotMatch(xml, /articles\/future</);
});

test("carries the news namespace, publication, date and escaped title", () => {
  const xml = buildNewsSitemap([item("a", "2026-11-30T08:00:00Z", `Tom's "AI" & <you>`)], "NUVORA", now);
  assert.match(xml, /xmlns:news="http:\/\/www\.google\.com\/schemas\/sitemap-news\/0\.9"/);
  assert.match(xml, /<news:name>NUVORA<\/news:name>\s*<news:language>en<\/news:language>/);
  assert.match(xml, /<news:publication_date>2026-11-30T08:00:00Z<\/news:publication_date>/);
  assert.match(xml, /<news:title>Tom&apos;s &quot;AI&quot; &amp; &lt;you&gt;<\/news:title>/);
});

test("no recent stories → a valid, empty urlset", () => {
  const xml = buildNewsSitemap([], "NUVORA", now);
  assert.match(xml, /<urlset[^>]*>\s*<\/urlset>/);
});

test("a section is indexable only when it has something to show", () => {
  assert.equal(sectionHasContent("reviews", 0, 4), false);
  assert.equal(sectionHasContent("reviews", 1, 0), true);
  assert.equal(sectionHasContent("tools", 0, 0), true, "the tool directory is always there");
  assert.equal(sectionHasContent("guides", 0, 4), true, "the guide library counts");
  assert.equal(sectionHasContent("guides", 0, 0), false);
  assert.equal(sectionHasContent("latest", 3, 0), true);
});
