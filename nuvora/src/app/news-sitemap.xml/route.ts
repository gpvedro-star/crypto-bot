import { getLiveArticles } from "@/lib/live-content";
import { buildNewsSitemap } from "@/lib/news-sitemap";
import { absoluteUrl } from "@/lib/seo";
import { site } from "@/content/site";

export const revalidate = 60;

export async function GET() {
  const articles = await getLiveArticles();
  const xml = buildNewsSitemap(
    articles.map((a) => ({ url: absoluteUrl(a.href), title: a.title, publishedAt: a.publishedAt })),
    site.name,
  );
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate" },
  });
}
