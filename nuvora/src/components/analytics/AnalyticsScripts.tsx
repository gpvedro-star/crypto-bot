import { GA4_ID } from "@/lib/analytics";

/**
 * Loads GA4 — only when NEXT_PUBLIC_GA4_ID is a valid measurement ID. Renders
 * nothing at all otherwise.
 *
 * Plain server-rendered <script> tags, deliberately not next/script: in the App
 * Router `beforeInteractive` does not emit a real tag, it queues the script for
 * the client bootstrap, so whether `gtag` exists before the first event depends
 * on hydration timing. A real inline tag runs in document order, so `gtag` and
 * the config always exist before any component's effect queues an event.
 *
 * The default config page view counts the initial load. On production
 * (2026-11-29) a hit went out on load even with `send_page_view: false`, so a
 * manual initial event double counted. AnalyticsEvents sends client-side route
 * changes only; enhanced measurement is off in the data stream. The measurement ID is validated to G-XXXXXXXX by parseGa4Id, so
 * nothing else can reach the inline script.
 */
export function AnalyticsScripts() {
  if (!GA4_ID) return null;
  const init = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA4_ID}');`;
  return (
    <>
      <script id="ga4-init" dangerouslySetInnerHTML={{ __html: init }} />
      <script id="ga4-loader" async src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`} />
    </>
  );
}
