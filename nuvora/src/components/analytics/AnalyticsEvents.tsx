"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { GA4_ID, articleSlugFromPath, classifyLink, crossedThresholds, trackEvent } from "@/lib/analytics";

/**
 * Site-wide GA4 events. Mounted once in the root layout; renders nothing, and
 * does nothing at all when GA4 is not enabled.
 *
 *   page_view       each client navigation (gtag's config sends the initial load)
 *   outbound_click  any link leaving the site
 *   affiliate_click any outbound link marked data-affiliate or rel="sponsored"
 *   scroll_depth    25 / 50 / 75 / 90 percent, once each per page
 *
 * Clicks and scrolling use one delegated listener each, not a listener per link.
 */
export function AnalyticsEvents() {
  const pathname = usePathname();
  const lastPageView = useRef<string | null>(null);
  const sent = useRef<Set<number>>(new Set());

  // page_view — deduplicated, so React StrictMode's double effect (dev) and any
  // re-render for the same path cannot send it twice.
  useEffect(() => {
    if (!GA4_ID) return;
    const key = pathname + window.location.search;
    if (lastPageView.current === key) return;
    const initialLoad = lastPageView.current === null;
    lastPageView.current = key;
    sent.current = new Set(); // a new page gets a fresh scroll-depth budget
    if (initialLoad) return; // gtag's config already counted the first load
    trackEvent("page_view", {
      page_path: pathname,
      page_location: window.location.href,
      page_title: document.title,
    });
  }, [pathname]);

  // Outbound and affiliate clicks.
  useEffect(() => {
    if (!GA4_ID) return;
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const link = classifyLink(anchor.getAttribute("href"), window.location.host, {
        rel: anchor.getAttribute("rel"),
        affiliate: anchor.getAttribute("data-affiliate"),
        partner: anchor.getAttribute("data-affiliate-partner"),
      });
      if (!link.outbound) return;
      const article_slug = articleSlugFromPath(window.location.pathname);
      trackEvent("outbound_click", { destination_domain: link.destinationDomain, article_slug });
      if (link.affiliate) {
        trackEvent("affiliate_click", { partner: link.partner, destination_url: link.destinationUrl, article_slug });
      }
    };
    // Capture phase: fires even if a handler further down stops propagation.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Scroll depth, throttled to one check per animation frame.
  useEffect(() => {
    if (!GA4_ID) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable < window.innerHeight * 0.5) return; // page barely scrolls: depth is meaningless
      const percent = Math.min(100, ((window.scrollY + window.innerHeight) / doc.scrollHeight) * 100);
      for (const threshold of crossedThresholds(percent, sent.current)) {
        sent.current.add(threshold);
        trackEvent("scroll_depth", {
          percent_scrolled: threshold,
          page_path: window.location.pathname,
          article_slug: articleSlugFromPath(window.location.pathname),
        });
      }
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(check);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}

