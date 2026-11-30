/**
 * Netlify build plugin: before a production build, save the published editorial
 * records so the prerendered pages contain them. No secret is configured for this:
 * where Netlify does not set up Blobs for the plugin by itself (CLI builds), the
 * site ID and API access Netlify hands every build plugin are passed straight to
 * the Blobs client, never logged or written to disk. Read-only on the store. See src/lib/editorial/build-snapshot.ts.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import { getStore } from "@netlify/blobs";
import { takeSnapshot } from "./snapshot.mjs";

// Same path as BUILD_SNAPSHOT_PATH; relative to the base directory (nuvora/).
const FILE = ".netlify/editorial-snapshot.json";

function openStore({ SITE_ID, NETLIFY_API_TOKEN }) {
  const name = "nuvora-editorial";
  return SITE_ID && NETLIFY_API_TOKEN ? getStore({ name, siteID: SITE_ID, token: NETLIFY_API_TOKEN }) : getStore(name);
}

export const onPreBuild = async ({ utils, constants }) => {
  // Never reuse an older snapshot.
  await rm(FILE, { force: true });
  if (process.env.CONTEXT !== "production") return;
  try {
    const records = await takeSnapshot(openStore(constants));
    await mkdir(".netlify", { recursive: true });
    await writeFile(FILE, JSON.stringify({ takenAt: new Date().toISOString(), records }));
    console.log(`editorial snapshot: ${records.length} published records`);
  } catch (error) {
    utils.build.failBuild(`Could not snapshot published articles, so the build stops: ${error.message}`);
  }
};
