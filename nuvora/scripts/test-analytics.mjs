/**
 * Offline tests for the analytics helpers (src/lib/analytics.ts): ID and token
 * validation, link classification, scroll thresholds. No network, no browser.
 *
 *   npm run test:analytics
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  articleSlugFromPath,
  classifyLink,
  crossedThresholds,
  gaBootstrap, parseGa4Id,
  parseVerificationToken,
  trackEvent,
} from "../src/lib/analytics.ts";

test("GA4 ID: only a real G- measurement ID activates analytics", () => {
  assert.equal(parseGa4Id("G-ABC123DEF4"), "G-ABC123DEF4");
  assert.equal(parseGa4Id("  G-ABC123DEF4 "), "G-ABC123DEF4");
  for (const bad of [undefined, null, "", "UA-12345-1", "G-", "g-abc123", "G-abc123", "G-ABC123;alert(1)", "GTM-ABCD123"]) {
    assert.equal(parseGa4Id(bad), null, String(bad));
  }
});

test("Search Console token: plain token only, never a whole tag", () => {
  assert.equal(parseVerificationToken("abcDEF0123456789_-xyz"), "abcDEF0123456789_-xyz");
  for (const bad of [undefined, "", "short", '<meta name="google-site-verification" content="x">', "a b c d e f g h i j k l"]) {
    assert.equal(parseVerificationToken(bad), null, String(bad));
  }
});

test("trackEvent is a silent no-op with no GA4 ID or no window", () => {
  assert.doesNotThrow(() => trackEvent("page_view", { page_path: "/" }));
});

test("article slug comes only from /articles/{slug}", () => {
  assert.equal(articleSlugFromPath("/articles/how-to-do-it"), "how-to-do-it");
  assert.equal(articleSlugFromPath("/articles/how-to-do-it/"), "how-to-do-it");
  assert.equal(articleSlugFromPath("/guides"), undefined);
  assert.equal(articleSlugFromPath("/articles/a/opengraph-image"), undefined);
});

test("links: internal, mailto and anchors are never outbound", () => {
  const host = "nuvora-news.netlify.app";
  for (const href of ["/guides", "#top", "mailto:a@b.co", "tel:123", "https://nuvora-news.netlify.app/x", "https://www.nuvora-news.netlify.app/x", null]) {
    assert.equal(classifyLink(href, host).outbound, false, String(href));
  }
});

test("links: the site's own host is internal even with a port (localhost:3000)", () => {
  assert.equal(classifyLink("/guides", "localhost:3000").outbound, false);
  assert.equal(classifyLink("http://localhost:3000/x", "localhost:3000").outbound, false);
  assert.equal(classifyLink("https://example.com/", "localhost:3000").outbound, true);
});

test("links: external is outbound, with domain and no query string in the URL", () => {
  const c = classifyLink("https://www.example.com/path?token=SECRET&x=1", "nuvora-news.netlify.app");
  assert.equal(c.outbound, true);
  assert.equal(c.affiliate, false);
  assert.equal(c.destinationDomain, "example.com");
  assert.equal(c.destinationUrl, "https://www.example.com/path");
});

test("links: affiliate only when explicitly marked", () => {
  const host = "nuvora-news.netlify.app";
  assert.equal(classifyLink("https://shop.example/x", host, { affiliate: "" }).affiliate, true);
  assert.equal(classifyLink("https://shop.example/x", host, { rel: "noopener sponsored" }).affiliate, true);
  assert.equal(classifyLink("https://shop.example/x", host, { rel: "noopener" }).affiliate, false);
  const named = classifyLink("https://shop.example/x", host, { affiliate: "", partner: "Acme" });
  assert.equal(named.partner, "Acme");
  assert.equal(classifyLink("https://shop.example/x", host, { affiliate: "" }).partner, "shop.example");
});

test("scroll depth: 25/50/75/90, each exactly once", () => {
  const sent = new Set();
  assert.deepEqual(crossedThresholds(10, sent), []);
  assert.deepEqual(crossedThresholds(30, sent), [25]);
  sent.add(25);
  assert.deepEqual(crossedThresholds(30, sent), []);
  assert.deepEqual(crossedThresholds(80, sent), [50, 75]);
  for (const t of [50, 75]) sent.add(t);
  assert.deepEqual(crossedThresholds(100, sent), [90]);
});

/** Runs the inline bootstrap against a minimal fake page. */
function bootGa({ readyState = "loading", idle = true } = {}) {
  const listeners = {}, appended = [], timers = [], idles = [];
  const window = {
    addEventListener: (type, fn) => ((listeners[type] ??= []).push(fn)),
    removeEventListener: (type, fn) => (listeners[type] = (listeners[type] ?? []).filter((f) => f !== fn)),
    setTimeout: (fn) => timers.push(fn),
    ...(idle ? { requestIdleCallback: (fn, options) => idles.push({ fn, options }) } : {}),
  };
  const document = { readyState, createElement: () => ({}), head: { appendChild: (el) => appended.push(el) } };
  new Function("window", "document", gaBootstrap("G-ABCD1234"))(window, document);
  const fire = (type) => [...(listeners[type] ?? [])].forEach((fn) => fn());
  return { window, appended, timers, idles, fire };
}

test("GA4 loader: nothing is fetched while the page is loading, events are queued", () => {
  const { window, appended } = bootGa();
  assert.equal(appended.length, 0);
  window.gtag("event", "search", { search_term: "x" });
  const queued = window.dataLayer.map((a) => a[0]);
  assert.deepEqual(queued, ["js", "config", "event"]);
});

test("GA4 loader: after load, waits for an idle moment, at most 2 seconds", () => {
  const { appended, idles, fire } = bootGa();
  fire("load");
  assert.equal(appended.length, 0);
  assert.deepEqual(idles[0].options, { timeout: 2000 });
  idles[0].fn();
  assert.equal(appended.length, 1);
  assert.equal(appended[0].src, "https://www.googletagmanager.com/gtag/js?id=G-ABCD1234");
  assert.equal(appended[0].async, true);
});

test("GA4 loader: the first interaction loads it at once, and only once", () => {
  for (const type of ["pointerdown", "keydown", "touchstart", "scroll"]) {
    const { appended, idles, fire } = bootGa();
    fire(type);
    assert.equal(appended.length, 1, type);
    fire("load");
    idles.forEach((i) => i.fn());
    fire("keydown");
    assert.equal(appended.length, 1, `${type}: loaded twice`);
  }
});

test("GA4 loader: works without requestIdleCallback, and when load already fired", () => {
  const { appended, timers } = bootGa({ readyState: "complete", idle: false });
  assert.equal(timers.length, 1);
  timers[0]();
  assert.equal(appended.length, 1);
});
