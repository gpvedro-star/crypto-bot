/**
 * Google Analytics 4, activated only by NEXT_PUBLIC_GA4_ID. With no ID (or a
 * malformed one) nothing renders, nothing loads and every call below is a
 * no-op, so the site behaves exactly as it did before analytics existed.
 *
 * Nothing here ever reads form contents: newsletter events carry only the
 * signup source, search events carry the term the visitor typed into the search
 * box, and no email address, name or free text from any form is sent.
 */

/** A GA4 web measurement ID looks like G-XXXXXXXXXX. Anything else is ignored. */
export function parseGa4Id(value: string | undefined | null): string | null {
  const id = (value ?? "").trim();
  return /^G-[A-Z0-9]{4,20}$/.test(id) ? id : null;
}

export const GA4_ID = parseGa4Id(process.env.NEXT_PUBLIC_GA4_ID);

/**
 * The inline GA4 bootstrap. `gtag` and its queue exist at once, so no event is
 * lost; gtag.js itself (the largest source of main-thread blocking on mobile) is
 * fetched once the page has loaded and the browser is idle, at most 2 seconds
 * after load, or at the visitor's first interaction, whichever comes first.
 * Trade-off: a visitor who leaves before then, without touching the page, is not
 * counted. `id` must already have passed parseGa4Id.
 */
export function gaBootstrap(id: string): string {
  return `window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${id}');
(function(w,d){var done=false,types=['pointerdown','keydown','touchstart','scroll'];
function load(){if(done)return;done=true;types.forEach(function(t){w.removeEventListener(t,load)});var s=d.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${id}';d.head.appendChild(s)}
function whenIdle(){if(w.requestIdleCallback)w.requestIdleCallback(load,{timeout:2000});else w.setTimeout(load,1500)}
types.forEach(function(t){w.addEventListener(t,load,{passive:true})});
if(d.readyState==='complete')whenIdle();else w.addEventListener('load',whenIdle)})(window,document);`;
}

/** Google Search Console HTML-tag verification token, or null. */
export function parseVerificationToken(value: string | undefined | null): string | null {
  const token = (value ?? "").trim();
  return /^[A-Za-z0-9_-]{16,128}$/.test(token) ? token : null;
}

export const GOOGLE_SITE_VERIFICATION = parseVerificationToken(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION);

export type AnalyticsParams = Record<string, string | number | boolean | undefined>;

type Gtag = (command: "event" | "config" | "js" | "consent", ...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

/** Sends one event. Silent no-op when GA4 is not enabled or not loaded. */
export function trackEvent(name: string, params: AnalyticsParams = {}): void {
  if (!GA4_ID || typeof window === "undefined" || typeof window.gtag !== "function") return;
  const clean: AnalyticsParams = {};
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== "") clean[key] = value;
  try {
    window.gtag("event", name, clean);
  } catch {
    /* analytics must never break the page */
  }
}

/** /articles/{slug} → slug, otherwise undefined. */
export function articleSlugFromPath(pathname: string): string | undefined {
  const m = /^\/articles\/([^/?#]+)\/?$/.exec(pathname);
  return m ? decodeURIComponent(m[1]) : undefined;
}

export interface LinkClassification {
  outbound: boolean;
  affiliate: boolean;
  destinationDomain?: string;
  /** Origin + path only: query strings can carry click or session tokens. */
  destinationUrl?: string;
  partner?: string;
}

/**
 * Classifies a link for outbound and affiliate tracking. An affiliate link is
 * one explicitly marked: `data-affiliate` (optionally `data-affiliate-partner`)
 * or `rel="sponsored"`. NUVORA has no affiliate links today; the moment one is
 * marked up, it is reported.
 */
export function classifyLink(
  href: string | null,
  currentHost: string,
  attrs: { rel?: string | null; affiliate?: string | null; partner?: string | null } = {},
): LinkClassification {
  if (!href) return { outbound: false, affiliate: false };
  let url: URL;
  try {
    url = new URL(href, `https://${currentHost}`);
  } catch {
    return { outbound: false, affiliate: false };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return { outbound: false, affiliate: false };
  const domain = url.hostname.replace(/^www\./, "");
  // currentHost may carry a port (window.location.host); hostnames never do.
  const ownDomain = currentHost.replace(/:\d+$/, "").replace(/^www\./, "");
  if (url.host === currentHost || domain === ownDomain) return { outbound: false, affiliate: false };
  const affiliate = attrs.affiliate != null || /\bsponsored\b/i.test(attrs.rel ?? "");
  return {
    outbound: true,
    affiliate,
    destinationDomain: domain,
    destinationUrl: `${url.origin}${url.pathname}`,
    partner: attrs.partner || domain,
  };
}

export const SCROLL_THRESHOLDS = [25, 50, 75, 90] as const;

/** Thresholds newly crossed, in order, given the percent scrolled and those already sent. */
export function crossedThresholds(percent: number, already: ReadonlySet<number>): number[] {
  return SCROLL_THRESHOLDS.filter((t) => percent >= t && !already.has(t));
}
