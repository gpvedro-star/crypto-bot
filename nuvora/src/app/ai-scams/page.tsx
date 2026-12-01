import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { aiScamsHub as hub } from "@/content/hubs/ai-scams";
import { getLiveArticles } from "@/lib/live-content";
import { hubMembers, hubSections, isHubLive } from "@/lib/topic-hubs";
import { breadcrumbSchema, buildMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/ui/JsonLd";
import { Breadcrumbs } from "@/components/article/Breadcrumbs";
import { HorizontalCard } from "@/components/cards/HorizontalCard";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { NewsletterBlock } from "@/components/sections/NewsletterBlock";

export const revalidate = 60;

export function generateMetadata(): Metadata {
  if (!isHubLive(hub.approved)) return {};
  return buildMetadata({ title: hub.title, description: hub.seoDescription, path: hub.path });
}

const externalLink = { rel: "noopener noreferrer", target: "_blank" } as const;

export default async function AiScamsPage() {
  if (!isHubLive(hub.approved)) notFound();
  const articles = await getLiveArticles();
  const sections = hubSections(hub, articles);
  const firstAid = hubMembers(hub, articles).find((a) => a.slug === hub.firstAid);
  const firstAidLink = "mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 font-sans text-[0.95rem] font-semibold text-navy-900 hover:bg-sky-300";

  return (
    <>
      <JsonLd data={breadcrumbSchema([{ name: "Home", path: "/" }, { name: "AI Scams", path: hub.path }])} />
      <div className="container-x">
        <Breadcrumbs items={[{ name: "AI Scams" }]} />
        <header className="pb-6 pt-8 sm:pt-12">
          <h1 className="headline max-w-4xl text-[2.5rem] sm:text-[3.6rem]">{hub.title}</h1>
          <p className="mt-4 max-w-2xl text-[1.2rem] leading-relaxed text-ink-700">{hub.intro}</p>
        </header>

        <section className="rounded-card bg-navy-900 p-6 text-white sm:p-8" aria-labelledby="first-aid">
          <h2 id="first-aid" className="headline text-[1.6rem] text-white sm:text-[2rem]">{hub.firstAidBox.heading}</h2>
          <p className="mt-3 max-w-2xl text-[1.08rem] leading-relaxed text-white/80">{hub.firstAidBox.text}</p>
          {firstAid ? (
            <Link href={firstAid.href} className={firstAidLink}>
              {firstAid.title} <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <a href={hub.firstAidBox.fallback.url} {...externalLink} className={firstAidLink}>
              {hub.firstAidBox.fallback.label} <span aria-hidden="true">→</span>
            </a>
          )}
        </section>

        <ol className="mt-6 grid gap-4 sm:grid-cols-3" aria-label="Three habits">
          {hub.habits.map((habit, i) => (
            <li key={habit.title} className="rounded-card border border-line bg-white p-6">
              <p className="tabular font-sans text-[0.85rem] font-semibold text-ink-500">{i + 1}</p>
              <p className="headline mt-2 text-[1.35rem]">{habit.title}</p>
              <p className="mt-2 text-[1.02rem] leading-relaxed text-ink-700">{habit.text}</p>
            </li>
          ))}
        </ol>
      </div>

      {sections.map((section) => (
        <section key={section.id} className="container-x mt-16" aria-labelledby={`group-${section.id}`}>
          <SectionHeading title={section.heading} id={`group-${section.id}`} />
          <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-12">
            {section.articles.map((a) => (
              <HorizontalCard key={a.slug} article={a} />
            ))}
          </div>
        </section>
      ))}

      <section className="container-x mt-20" aria-labelledby="report-a-scam">
        <SectionHeading title={hub.reportHeading} id="report-a-scam" />
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {hub.reportLinks.map((link) => (
            <li key={link.url} className="rounded-card border border-line bg-white p-6">
              <a href={link.url} {...externalLink} className="inline-flex min-h-[44px] items-center font-sans text-[1.15rem] font-semibold text-navy-900 underline decoration-line-strong hover:decoration-navy-900">
                {link.label}
              </a>
              <p className="text-[1rem] leading-relaxed text-ink-500">{link.note}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-20">
        <NewsletterBlock source="hub-ai-scams" />
      </div>
    </>
  );
}
