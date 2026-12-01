/**
 * A topic hub gathers published articles on one subject and links them to each
 * other. Approved article text cannot carry in-body links (body.ts flattens
 * them), so these links live around the article and never change its words.
 */
export interface HubGroup {
  id: string;
  heading: string;
  /** Article slugs. One that is not published yet is simply skipped. */
  slugs: string[];
}

export interface HubDefinition {
  /** An article carrying exactly this keyword joins without a code change. */
  keyword: string;
  /** The "it already happened" guide: listed first and linked from every member. */
  firstAid: string;
  /** In page order. The last group is the oldest material. */
  groups: HubGroup[];
  /** Heading for articles that joined by keyword. */
  otherHeading: string;
}

interface HubArticle {
  slug: string;
  tags: string[];
}

export interface HubSection<T> {
  id: string;
  heading: string;
  articles: T[];
}

export function hubSections<T extends HubArticle>(hub: HubDefinition, published: T[]): HubSection<T>[] {
  const bySlug = new Map(published.map((a) => [a.slug, a]));
  const listed = new Set([hub.firstAid, ...hub.groups.flatMap((g) => g.slugs)]);
  const keyword = hub.keyword.toLowerCase();
  const sections: HubSection<T>[] = hub.groups.map((g) => ({
    id: g.id,
    heading: g.heading,
    articles: g.slugs.flatMap((s) => bySlug.get(s) ?? []),
  }));
  const joined = published.filter((a) => !listed.has(a.slug) && a.tags.some((t) => t.toLowerCase() === keyword));
  sections.splice(-1, 0, { id: "other", heading: hub.otherHeading, articles: joined });
  return sections.filter((s) => s.articles.length > 0);
}

/** Every published member, once, in page order. */
export function hubMembers<T extends HubArticle>(hub: HubDefinition, published: T[]): T[] {
  const firstAid = published.filter((a) => a.slug === hub.firstAid);
  return [...firstAid, ...hubSections(hub, published).flatMap((s) => s.articles)];
}

/**
 * The links shown under one member. The next article in page order is always
 * among them (wrapping around), so no member is left without an incoming link.
 */
export function seriesLinks<T extends HubArticle>(hub: HubDefinition, published: T[], slug: string, limit = 3): T[] {
  const members = hubMembers(hub, published);
  if (!members.some((a) => a.slug === slug)) return [];
  const sections = hubSections(hub, published);
  const ring = sections.flatMap((s) => s.articles);
  const at = ring.findIndex((a) => a.slug === slug);
  const after = at < 0 ? ring : [...ring.slice(at + 1), ...ring.slice(0, at)];
  const sameGroup = sections.find((s) => s.articles.some((a) => a.slug === slug))?.articles ?? [];
  const picks = [...members.filter((a) => a.slug === hub.firstAid), ...after.slice(0, 1), ...sameGroup, ...after];
  return [...new Set(picks)].filter((a) => a.slug !== slug).slice(0, limit);
}

/**
 * Approval gate. Until the hub's own text is approved it does not exist on the
 * live site, whoever deploys; a local preview has to ask for it.
 */
export function isHubLive(approved: boolean, env: Record<string, string | undefined> = process.env): boolean {
  return approved || (env.NUVORA_HUB_PREVIEW === "1" && env.CONTEXT !== "production");
}
