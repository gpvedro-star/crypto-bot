import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getAllArticles } from "@/lib/content";
import { getLiveArticle, getLiveArticles, getLiveRelated } from "@/lib/live-content";
import { aiScamsHub } from "@/content/hubs/ai-scams";
import { isHubLive, seriesLinks } from "@/lib/topic-hubs";
import { categoryMap } from "@/content/categories";
import { absoluteUrl, articleSchema, breadcrumbSchema, buildMetadata, faqSchema } from "@/lib/seo";
import { JsonLd } from "@/components/ui/JsonLd";
import { ArticleView } from "@/components/article/ArticleView";
import { ArticleViewEvent } from "@/components/analytics/ArticleViewEvent";

interface Params {
  slug: string;
}

/**
 * Repository articles are prerendered at build. Editorial records published
 * later are rendered on first request and then cached — `dynamicParams` is
 * what lets a new publication appear without a rebuild.
 */
export function generateStaticParams(): Params[] {
  return getAllArticles().map((a) => ({ slug: a.slug }));
}

export const dynamicParams = true;
export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getLiveArticle(slug);
  if (!article) return {};
  // Share previews use the article's real hero photo. Stored heroes are served
  // from /media/articles/{content_id} as 1920×1280 JPEG.
  const hero = article.featuredImage;
  const storedHero = hero.src.startsWith("/media/articles/");
  const meta = buildMetadata({
    title: article.seoTitle ?? article.title,
    description: article.seoDescription ?? article.excerpt,
    path: article.href,
    // Without a stored hero (fallback art is an SVG, which share previews
    // do not render) the site-wide card is used instead.
    ...(storedHero
      ? { image: hero.src, imageWidth: 1920, imageHeight: 1280, imageType: "image/jpeg" }
      : {}),
    type: "article",
  });
  return {
    ...meta,
    authors: [{ name: article.author.name, url: absoluteUrl(`/authors/${article.author.slug}`) }],
    keywords: article.tags,
    openGraph: {
      ...meta.openGraph,
      type: "article",
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [absoluteUrl(`/authors/${article.author.slug}`)],
      section: categoryMap[article.category].name,
      tags: article.tags,
    },
  };
}

export default async function ArticlePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const article = await getLiveArticle(slug);
  if (!article) notFound();
  const related = await getLiveRelated(article, 4);
  const faq = article.content.find((b) => b.type === "faq");
  const cat = categoryMap[article.category];
  const inSeries = seriesLinks(aiScamsHub, await getLiveArticles(), article.slug);
  const series = inSeries.length
    ? {
        heading: "More on AI scams",
        links: inSeries.map((a) => ({ href: a.href, title: a.title })),
        hub: isHubLive(aiScamsHub.approved) ? { href: aiScamsHub.path, label: "See all AI scam guides" } : undefined,
      }
    : undefined;

  return (
    <>
      <JsonLd
        data={[
          articleSchema(article),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: cat.name, path: `/${cat.slug}` },
            { name: article.title, path: article.href },
          ]),
          ...(faq && faq.type === "faq" ? [faqSchema(faq.items)] : []),
        ]}
      />
      <ArticleViewEvent contentId={article.id} slug={article.slug} category={article.category} />
      <ArticleView article={article} related={related} series={series} />
    </>
  );
}
