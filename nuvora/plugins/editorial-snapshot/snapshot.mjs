/** Reads the published records. Throws on anything that would leave the build short. */
export async function takeSnapshot(store) {
  const index = await store.get("index/published", { type: "json" });
  if (!index || !Array.isArray(index.ids)) throw new Error("published index is missing from the editorial store");
  const records = await Promise.all(
    index.ids.map(async (id) => {
      const record = await store.get(`record/${id}`, { type: "json" });
      if (!record) throw new Error(`indexed record ${id} could not be read`);
      return record;
    }),
  );
  // Drafts never leave the store, even if the index is stale.
  const published = records.filter((r) => r.publish_status === "published");
  if (published.length === 0) throw new Error("the editorial store returned no published records");
  return published;
}
