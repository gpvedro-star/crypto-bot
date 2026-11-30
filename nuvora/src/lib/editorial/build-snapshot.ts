import type { EditorialRecord } from "./contract";

/**
 * Published records for the production build.
 *
 * `next build` has no Blobs credentials, so it used to resolve to the local-dev
 * store, find nothing, and prerender listing pages, sitemap and feed with no
 * articles. Those empty pages then went live until ISR replaced them. The
 * editorial-snapshot build plugin (plugins/editorial-snapshot), which does have
 * Blobs access, saves the published records here before the build.
 *
 * Only the build reads this file. The running site always reads the live store.
 */
export const BUILD_SNAPSHOT_PATH = ".netlify/editorial-snapshot.json";

export function isProductionBuild(env: Record<string, string | undefined> = process.env): boolean {
  return env.NEXT_PHASE === "phase-production-build" && env.CONTEXT === "production";
}

/** Throws rather than return nothing: a failed build is better than an empty site. */
export async function readBuildSnapshot(path: string = BUILD_SNAPSHOT_PATH): Promise<EditorialRecord[]> {
  const { readFile } = await import("node:fs/promises");
  let records: unknown;
  try {
    records = (JSON.parse(await readFile(path, "utf8")) as { records?: unknown }).records;
  } catch (error) {
    throw new Error(`[build-snapshot] cannot read the editorial snapshot at ${path}: ${String(error)}`);
  }
  if (!Array.isArray(records) || records.length === 0) {
    throw new Error(`[build-snapshot] the editorial snapshot at ${path} has no records`);
  }
  return records as EditorialRecord[];
}
