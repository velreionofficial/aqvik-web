import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, Calculator } from "lucide-react";

import { Container } from "@/components/layout/container";
import { formatDate, sharePrice, StatusPill } from "@/components/ipo/ipo-bits";
import { books, partHref } from "@/content/books";
import { hub } from "@/content/home";
import { sortedIpos } from "@/content/ipos";
import { toolCount, toolGroups } from "@/content/tool-groups";
import { todayIST } from "@/lib/ipo/calc";

const book0 = books[0]!;
const digitalThugLifeHref = `/books/${book0.slug}`;
const bookCases = book0.cases.map((c) => ({ slug: c.slug, n: c.n, title: c.title, scam: c.scam, href: partHref(book0, c, c.parts[0]!) }));

const allTools = toolGroups.flatMap((g) => g.tools);
const popularTools = hub.popular.map((slug) => allTools.find((t) => t.slug === slug)).filter((t) => t !== undefined);

const cardClass =
  "glass group flex h-full flex-col rounded-2xl p-6 transition-colors hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-7";

/**
 * Top of the homepage: the three things people come to aqvik.com for — tools, the IPO
 * calendar and the free book — with direct links into each. The IPO strip reads the same
 * published, validated entries as /ipo, so it can never show anything the calendar does not.
 */
export function HomeHub() {
  const today = todayIST();
  const ipos = sortedIpos(today).filter((r) => r.status === "open" || r.status === "upcoming");
  const openCount = ipos.filter((r) => r.status === "open").length;
  const { tools, ipo, book } = hub.cards;

  return (
    <section aria-labelledby="hub-heading" className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hero-wash" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid-fade" />

      <Container>
        <div className="relative pb-16 pt-12 lg:pb-24 lg:pt-20">
          <p className="eyebrow">{hub.eyebrow}</p>
          <h1
            id="hub-heading"
            className="mt-5 max-w-[18ch] text-[2.25rem] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-5xl lg:text-[3.5rem]"
          >
            {hub.headline}
          </h1>
          <p className="mt-6 max-w-measure text-[1.0625rem] leading-relaxed text-muted sm:text-lg">{hub.subheadline}</p>

          {/* The three doors. */}
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            <li>
              <Link href={tools.href} className={cardClass}>
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary-soft">
                  <Calculator aria-hidden="true" className="size-4" />
                  {tools.tag} · {toolCount}
                </span>
                <span className="mt-4 text-[1.25rem] font-semibold text-foreground">{tools.title}</span>
                <span className="mt-2.5 flex-1 text-[0.9375rem] leading-relaxed text-muted">{tools.line}</span>
                <span className="mt-6 inline-flex items-center gap-1.5 text-sm text-primary-soft">
                  {tools.cta}
                  <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
            <li>
              <Link href={ipo.href} className={cardClass}>
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary-soft">
                  <CalendarDays aria-hidden="true" className="size-4" />
                  {ipo.tag}
                  {openCount > 0 ? <span className="rounded-full bg-[#22C55E]/15 px-2 py-0.5 normal-case tracking-normal text-[#4ADE80]">{openCount} open now</span> : null}
                </span>
                <span className="mt-4 text-[1.25rem] font-semibold text-foreground">{ipo.title}</span>
                <span className="mt-2.5 flex-1 text-[0.9375rem] leading-relaxed text-muted">{ipo.line}</span>
                <span className="mt-6 inline-flex items-center gap-1.5 text-sm text-primary-soft">
                  {ipo.cta}
                  <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
            <li>
              <Link href={book.href} className={`${cardClass} flex-row gap-5`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- small static cover */}
                <img
                  src={book.cover}
                  alt="Digital Thug Life book cover"
                  width={84}
                  height={135}
                  className="h-[135px] w-[84px] shrink-0 rounded-lg object-cover shadow-[0_10px_24px_-8px_rgba(255,45,61,.55)] ring-1 ring-white/10 transition-transform group-hover:-translate-y-0.5"
                />
                <span className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#FF6B76]">
                    <BookOpen aria-hidden="true" className="size-4" />
                    {book.tag}
                  </span>
                  <span className="mt-3 text-[1.125rem] font-semibold leading-snug text-foreground">{book.title}</span>
                  <span className="mt-2 flex-1 text-[0.9375rem] leading-relaxed text-muted">{book.line}</span>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm text-primary-soft">
                    {book.cta}
                    <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </span>
              </Link>
            </li>
          </ul>

          {/* Popular tools: one tap to the calculator people search for most. */}
          <div className="mt-12">
            <h2 className="eyebrow">{hub.popularLabel}</h2>
            <ul className="mt-4 flex flex-wrap gap-2.5">
              {popularTools.map((t) => (
                <li key={t.slug}>
                  <Link
                    href={`/tools/${t.slug}`}
                    className="glass inline-flex items-center rounded-full px-4 py-2 text-sm text-foreground transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {t.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/tools" className="inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm text-primary-soft hover:underline">
                  All {toolCount} tools
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </li>
            </ul>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-12">
            {/* IPOs this week: facts only, the same entries as /ipo. */}
            <div className="min-w-0">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="eyebrow">{hub.ipoLabel}</h2>
                <Link href="/ipo" className="text-sm text-primary-soft hover:underline">{hub.ipoAll}</Link>
              </div>
              {ipos.length === 0 ? (
                <p className="glass mt-4 rounded-2xl p-5 text-[0.9375rem] text-muted">{hub.ipoEmpty}</p>
              ) : (
                <ul className="glass mt-4 divide-y divide-hairline rounded-2xl">
                  {ipos.slice(0, 4).map(({ ipo: i, status }) => (
                    <li key={i.slug}>
                      <Link
                        href={`/ipo/${i.slug}`}
                        className="flex flex-col gap-2 px-5 py-4 transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:flex-row sm:items-center sm:justify-between"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-foreground">{i.company}</span>
                          <span className="mt-0.5 block text-sm text-muted">
                            {formatDate(i.timeline.open)} – {formatDate(i.timeline.close)} · {sharePrice(i.priceBand.low)}–{sharePrice(i.priceBand.high)} · lot {i.lotSize}
                          </span>
                        </span>
                        <span className="self-start sm:self-auto"><StatusPill status={status} /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* From the book: the first cases, straight into the reader. */}
            <div className="min-w-0">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="eyebrow">{hub.bookLabel}</h2>
                <Link href={digitalThugLifeHref} className="text-sm text-primary-soft hover:underline">{hub.bookAll}</Link>
              </div>
              <ul className="glass mt-4 divide-y divide-hairline rounded-2xl">
                {bookCases.slice(0, 4).map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={c.href}
                      className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#FF2D3D]/15 text-sm font-semibold text-[#FF6B76]">{c.n}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-foreground">{c.title}</span>
                        <span className="mt-0.5 block truncate text-sm text-muted">{c.scam}</span>
                      </span>
                      <ArrowRight aria-hidden="true" className="ml-auto size-4 shrink-0 text-primary-soft" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
