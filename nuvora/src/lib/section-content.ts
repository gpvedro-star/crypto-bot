/**
 * Whether a section page has anything to show. An empty one stays reachable but
 * is kept out of the index and the sitemap until its first story. The tool
 * directory is always there; the guides page also has the guide library.
 */
export function sectionHasContent(slug: string, stories: number, guideCount: number): boolean {
  return stories > 0 || slug === "tools" || (slug === "guides" && guideCount > 0);
}
