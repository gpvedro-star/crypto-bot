import { revalidatePath } from "next/cache";
import { purgeCache } from "@netlify/functions";
import type { EditorialRecord } from "./contract";
import { resolveBlobScope } from "./blob-scope";

/**
 * Drops the cached renders a record appears in, so publishing, unpublishing or
 * editing shows up within seconds instead of at the next deploy. Every page
 * also carries its own `revalidate`, so this is an accelerator, not the only
 * thing keeping the site current.
 *
 * Two layers hold a page, and both must be cleared:
 *   1. Next's own ISR cache — `revalidatePath` clears it immediately (verified
 *      against a production build: a 404 cached before publication is replaced
 *      on the very next request).
 *   2. Netlify's CDN (Durable + Edge), which caches the response in front of
 *      Next, including a 404. A request for a URL before it is published stores
 *      that 404, and the CDN would keep serving it — a "Page not found" title
 *      with `noindex` on a live article — until its own TTL ran out. So after
 *      the Next caches are cleared, the site's CDN cache is purged too.
 *
 * Order matters: Next first, then the CDN, so the next request re-renders from
 * fresh data instead of re-caching a stale render.
 */
export async function revalidateForRecord(record: EditorialRecord): Promise<string[]> {
  const paths = [
    "/",
    `/articles/${record.slug}`,
    "/ai-scams",
    "/search",
    "/search-index.json",
    "/sitemap.xml",
    "/news-sitemap.xml",
    "/feed.xml",
    "/api/v1/articles",
    `/api/v1/articles/${record.slug}`,
    "/api/v1/categories",
  ];
  const done: string[] = [];
  for (const path of paths) {
    try {
      revalidatePath(path);
      done.push(path);
    } catch (error) {
      console.error("[editorial] revalidate failed", { path, error: String(error) });
    }
  }
  // /latest and the section pages are prerendered under the /[category] route.
  // A concrete path does not clear a prerendered dynamic segment, so the route
  // itself is revalidated — coarser, but it only happens on a status change.
  for (const route of ["/[category]"]) {
    try {
      revalidatePath(route, "page");
      done.push(route);
    } catch (error) {
      console.error("[editorial] revalidate failed", { path: route, error: String(error) });
    }
  }
  done.push(await purgeCdn());
  return done;
}

/**
 * Purges the site's Netlify CDN cache. Production only: previews and local
 * runs neither need it nor may touch the production cache. It uses the token
 * and site id Netlify injects into the function runtime — nothing is stored in
 * the repository. A failure is logged and reported, never thrown: a purge that
 * fails must not undo or fail a publication (the page's own `revalidate` still
 * bounds staleness).
 */
async function purgeCdn(): Promise<string> {
  if (resolveBlobScope() !== "global") return "cdn-purge:skipped (not production)";
  try {
    await purgeCache();
    return "cdn-purge";
  } catch (error) {
    console.error("[editorial] CDN purge failed", { error: String(error) });
    return "cdn-purge:FAILED";
  }
}
