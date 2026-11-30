"use client";

import { useEffect, useRef } from "react";
import { trackEvent } from "@/lib/analytics";

/**
 * article_view: one event per article page view, with the story's identity.
 * Rendered by the article route only. A no-op when GA4 is not enabled.
 */
export function ArticleViewEvent({ contentId, slug, category }: { contentId: string; slug: string; category: string }) {
  const sent = useRef<string | null>(null);
  useEffect(() => {
    if (sent.current === slug) return; // StrictMode / re-render guard
    sent.current = slug;
    trackEvent("article_view", { content_id: contentId, slug, category });
  }, [contentId, slug, category]);
  return null;
}
