/** Google News sitemap: only stories from the last two days belong in it. */
const WINDOW_MS = 48 * 60 * 60 * 1000;

export interface NewsItem {
  url: string;
  title: string;
  publishedAt: string;
}

const escape = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export function buildNewsSitemap(items: NewsItem[], publication: string, now: Date = new Date()): string {
  const urls = items
    .filter((item) => {
      const age = now.getTime() - new Date(item.publishedAt).getTime();
      return age >= 0 && age <= WINDOW_MS;
    })
    .slice(0, 1000)
    .map(
      (item) => `
  <url>
    <loc>${escape(item.url)}</loc>
    <news:news>
      <news:publication>
        <news:name>${escape(publication)}</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${escape(item.publishedAt)}</news:publication_date>
      <news:title>${escape(item.title)}</news:title>
    </news:news>
  </url>`,
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${urls}
</urlset>
`;
}
