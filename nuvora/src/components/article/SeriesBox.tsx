import Link from "next/link";

export interface Series {
  heading: string;
  links: { href: string; title: string }[];
  /** Absent while the hub page is not live. */
  hub?: { href: string; label: string };
}

/** Related guides on the same subject, shown right where the article ends. */
export function SeriesBox({ series }: { series: Series }) {
  return (
    <aside className="mt-12 rounded-card border border-line bg-white p-6" aria-labelledby="series-box">
      <h2 id="series-box" className="flex items-center gap-2 font-sans text-[0.8rem] font-semibold uppercase tracking-[0.12em] text-navy-700">
        <span className="inline-block h-2 w-2 rounded-full bg-sky-500" aria-hidden="true" />
        {series.heading}
      </h2>
      <ul className="mt-3 divide-y divide-line">
        {series.links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="flex min-h-[44px] items-center justify-between gap-4 py-3 font-serif text-[1.08rem] font-semibold leading-snug text-navy-900 hover:underline"
            >
              <span>{link.title}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>
      {series.hub && (
        <Link
          href={series.hub.href}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line-strong px-5 font-sans text-[0.92rem] font-semibold text-navy-900 transition-colors hover:border-navy-900 hover:bg-navy-900 hover:text-white"
        >
          {series.hub.label}
          <span aria-hidden="true">→</span>
        </Link>
      )}
    </aside>
  );
}
