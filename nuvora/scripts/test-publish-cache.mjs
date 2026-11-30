/**
 * Publish-time cache regression test.
 *
 * A public article URL requested BEFORE publication caches a 404 with noindex.
 * The moment the article is published, that URL must serve the article's own
 * status, title, description, canonical, robots and JSON-LD — with no waiting —
 * and the homepage, section page, sitemap and feed must already list it.
 *
 * Only meaningful against a PRODUCTION build (`npm run build && next start`):
 * `next dev` does not cache pages, so it cannot show this bug.
 *
 *   EDITORIAL_TEST_BASE_URL   default http://localhost:3931
 *   EDITORIAL_TEST_ADMIN_KEY  the server's NUVORA_EDITORIAL_API_KEY
 *
 *   npm run test:publish-cache
 *
 * Keys come from the environment and are never printed. Refuses to run against
 * production. Uses one throwaway record and deletes it afterwards.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";

const BASE = (process.env.EDITORIAL_TEST_BASE_URL ?? "http://localhost:3931").replace(/\/$/, "");
const ADMIN = process.env.EDITORIAL_TEST_ADMIN_KEY ?? "";
if (!ADMIN) {
  console.error("Set EDITORIAL_TEST_ADMIN_KEY.");
  process.exit(2);
}
if (/nuvora-news\.(netlify\.app|com)/.test(BASE)) {
  console.error("Refusing to run publication tests against production.");
  process.exit(2);
}

const RUN = Date.now().toString(36);
const ID = `TEST-PUBCACHE-${RUN.toUpperCase()}`;
const SLUG = `test-pubcache-${RUN}`;
const TITLE = `Publish cache test ${RUN}`;
const SEO_TITLE = `Publish cache SEO title ${RUN}`;
const DESC = `Description for the publish-time cache test ${RUN}.`;

const api = (method, path, body) =>
  fetch(`${BASE}${path}`, {
    method,
    headers: { Authorization: `Bearer ${ADMIN}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
const page = async (path) => {
  const res = await fetch(`${BASE}${path}`);
  return { status: res.status, html: await res.text() };
};
const tag = (html, re) => (html.match(re) ?? [])[1] ?? null;
const titleOf = (h) => tag(h, /<title>([^<]*)<\/title>/);
const robotsOf = (h) => tag(h, /<meta name="robots" content="([^"]*)"/);
const canonOf = (h) => tag(h, /<link rel="canonical" href="([^"]*)"/);
const descOf = (h) => tag(h, /<meta name="description" content="([^"]*)"/);
const jsonLd = (h) =>
  [...h.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap((m) => {
    const j = JSON.parse(m[1]);
    return Array.isArray(j) ? j : [j];
  });

before(async () => {
  const probe = await fetch(`${BASE}/robots.txt`).catch(() => null);
  assert.ok(probe && probe.ok, `Server not reachable at ${BASE}`);
});
after(async () => {
  await api("DELETE", `/api/v1/editorial/articles/${ID}`);
});

test("1. before publication the URL is a real 404 with noindex — and that 404 gets cached", async () => {
  const first = await page(`/articles/${SLUG}`);
  assert.equal(first.status, 404);
  assert.match(robotsOf(first.html) ?? "", /noindex/);
  assert.match(titleOf(first.html) ?? "", /Page not found/);
  const second = await page(`/articles/${SLUG}`); // now served from cache
  assert.equal(second.status, 404);
});

test("2. a draft is still 404 (drafts never leak)", async () => {
  const r = await api("POST", "/api/v1/editorial/articles", {
    content_id: ID,
    project: "AI",
    category: "guides",
    final_headline: TITLE,
    summary: "Temporary record for the publish-time cache test.",
    slug: SLUG,
    author: "NUVORA",
    seo_title: SEO_TITLE,
    seo_description: DESC,
    sources: [{ title: "Example", url: "https://example.com/source" }],
    article_body: [
      { type: "paragraph", text: "First paragraph of the publish-time cache test body." },
      { type: "paragraph", text: "Second paragraph of the publish-time cache test body." },
    ],
  });
  assert.equal(r.status, 201);
  const p = await page(`/articles/${SLUG}`);
  assert.equal(p.status, 404);
  assert.match(robotsOf(p.html) ?? "", /noindex/);
});

test("3. IMMEDIATELY after publish: 200, own title/description/canonical, index, article JSON-LD", async () => {
  const pub = await api("POST", `/api/v1/editorial/articles/${ID}/publish`, { publish_status: "published" });
  assert.equal(pub.status, 200);
  const body = await pub.json();
  assert.ok(body.revalidated.includes(`/articles/${SLUG}`), "article path revalidated");
  assert.ok(body.revalidated.includes("/") && body.revalidated.includes("/sitemap.xml") && body.revalidated.includes("/feed.xml"));
  assert.ok(body.revalidated.some((x) => x.startsWith("cdn-purge")), "CDN purge step ran or was reported skipped");

  // No waiting, no cache-busting query: the exact URL a crawler would fetch.
  const p = await page(`/articles/${SLUG}`);
  assert.equal(p.status, 200);
  assert.match(titleOf(p.html) ?? "", new RegExp(SEO_TITLE));
  assert.doesNotMatch(titleOf(p.html) ?? "", /Page not found/);
  assert.equal(descOf(p.html), DESC);
  // Self-referencing canonical: the configured site origin + this article's own path.
  const site = canonOf((await page("/")).html);
  assert.equal(canonOf(p.html), `${site.replace(/\/$/, "")}/articles/${SLUG}`);
  assert.doesNotMatch(robotsOf(p.html) ?? "", /noindex/, "published article is indexable");
  const article = jsonLd(p.html).find((x) => x["@type"] === "NewsArticle");
  assert.ok(article, "NewsArticle JSON-LD present");
  assert.equal(article.headline, TITLE);
  assert.match(article.mainEntityOfPage, new RegExp(`/articles/${SLUG}$`));
  assert.match(p.html, /og:title/);
  assert.match(p.html, /twitter:card/);
});

test("4. IMMEDIATELY after publish: homepage, section page, sitemap and feed list it", async () => {
  assert.ok((await page("/")).html.includes(`/articles/${SLUG}`), "homepage");
  assert.ok((await page("/guides")).html.includes(`/articles/${SLUG}`), "section page");
  assert.ok((await page("/latest")).html.includes(`/articles/${SLUG}`), "/latest");
  assert.ok((await page("/sitemap.xml")).html.includes(`/articles/${SLUG}`), "sitemap");
  assert.ok((await page("/feed.xml")).html.includes(`/articles/${SLUG}`), "feed");
});

test("5. a genuinely nonexistent article is still a 404 with noindex", async () => {
  const p = await page(`/articles/does-not-exist-${RUN}`);
  assert.equal(p.status, 404);
  assert.match(robotsOf(p.html) ?? "", /noindex/);
  assert.match(titleOf(p.html) ?? "", /Page not found/);
});

test("6. after deletion the URL is a 404 again immediately", async () => {
  const del = await api("DELETE", `/api/v1/editorial/articles/${ID}`);
  assert.equal(del.status, 200);
  const p = await page(`/articles/${SLUG}`);
  assert.equal(p.status, 404);
  assert.match(robotsOf(p.html) ?? "", /noindex/);
});
