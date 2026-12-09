import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

import { Container } from "@/components/layout/container";
import { formatDate, sharePrice, StatusPill } from "@/components/ipo/ipo-bits";
import { HubEmi } from "@/components/sections/hub-emi";
import { HubSearch } from "@/components/sections/hub-search";
import { books, partHref } from "@/content/books";
import { hub } from "@/content/home";
import { sortedIpos } from "@/content/ipos";
import { toolCount, toolGroups } from "@/content/tool-groups";
import { todayIST } from "@/lib/ipo/calc";

const book0 = books[0]!;
const bookHref = `/books/${book0.slug}`;
const bookCases = book0.cases.map((c) => ({ slug: c.slug, n: c.n, title: c.title, scam: c.scam, href: partHref(book0, c, c.parts[0]!) }));

const allTools = toolGroups.flatMap((g) => g.tools);
const searchTools = allTools.map(({ slug, name, cardLine, keywords }) => ({ slug, name, cardLine, keywords }));
const popularTools = hub.popular.map((slug) => allTools.find((t) => t.slug === slug)).filter((t) => t !== undefined);

/**
 * Top of the homepage (9 Dec 2026). Built for the first glance: one message, one search box
 * and one live calculator, then the IPO calendar and the book. Low visual complexity on
 * purpose; the live EMI card is the single raised element. The IPO list reads the same
 * published, validated entries as /ipo, facts only.
 */
export function HomeHub() {
  const ipos = sortedIpos(todayIST()).filter((r) => r.status === "open" || r.status === "upcoming");

  return (
    <>
      <section aria-labelledby="hub-heading" className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hero-wash" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid-fade" />

        <Container>
          <div className="relative grid items-center gap-12 pb-16 pt-12 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-16 lg:pb-24 lg:pt-20 xl:grid-cols-[minmax(0,1fr)_27rem]">
            <div className="min-w-0">
              <h1
                id="hub-heading"
                className="max-w-[16ch] text-[2.375rem] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[3.25rem] lg:text-[3.75rem]"
              >
                {hub.headline}
              </h1>
              <p className="mt-6 max-w-[38rem] text-[1.0625rem] leading-relaxed text-muted sm:text-lg">{hub.subheadline}</p>

              <div className="mt-9">
                <HubSearch tools={searchTools} total={toolCount} />
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-sm text-muted-dim">{hub.popularLabel}:</span>
                {popularTools.map((t) => (
                  <Link
                    key={t.slug}
                    href={`/tools/${t.slug}`}
                    className="rounded-full border border-white/10 px-3.5 py-1.5 text-sm text-foreground transition-colors hover:border-primary/60 hover:text-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {t.name}
                  </Link>
                ))}
                <Link href="/tools" className="inline-flex items-center gap-1 px-2 py-1.5 text-sm text-primary-soft hover:underline">
                  All {toolCount} tools
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </div>

              <ul className="mt-9 flex flex-col gap-2.5 text-sm text-muted sm:flex-row sm:flex-wrap sm:gap-x-6">
                {hub.trust.map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <Check aria-hidden="true" className="size-4 shrink-0 text-[#4ADE80]" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            <HubEmi />
          </div>
        </Container>
      </section>

      <section aria-label="IPO calendar and free book" className="border-t border-hairline">
        <Container>
          <div className="grid grid-cols-1 gap-14 py-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16 lg:py-24">
            {/* IPO calendar: open and upcoming, facts only. */}
            <div className="min-w-0">
              <div className="flex items-end justify-between gap-4">
                <h2 className="text-[1.75rem] font-semibold tracking-[-0.02em] sm:text-[2rem]">{hub.ipoTitle}</h2>
                <Link href="/ipo" className="shrink-0 text-sm text-primary-soft hover:underline">{hub.ipoAll}</Link>
              </div>
              <p className="mt-2 max-w-[34rem] text-[0.9375rem] text-muted">{hub.ipoLine}</p>
              {ipos.length === 0 ? (
                <p className="mt-6 rounded-2xl border border-white/10 p-5 text-[0.9375rem] text-muted">{hub.ipoEmpty}</p>
              ) : (
                <ul className="mt-6 divide-y divide-hairline border-y border-hairline">
                  {ipos.slice(0, 4).map(({ ipo: i, status }) => (
                    <li key={i.slug}>
                      <Link
                        href={`/ipo/${i.slug}`}
                        className="group flex flex-col gap-2 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                      >
                        <span className="min-w-0">
                          <span className="block font-medium text-foreground group-hover:text-primary-soft">{i.company}</span>
                          <span className="mt-0.5 block text-sm tabular-nums text-muted">
                            {formatDate(i.timeline.open)} – {formatDate(i.timeline.close)}, {sharePrice(i.priceBand.low)}–{sharePrice(i.priceBand.high)}, lot of {i.lotSize}
                          </span>
                        </span>
                        <span className="self-start sm:self-auto"><StatusPill status={status} /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* The book: cover, one line, and the first cases straight into the reader. */}
            <div className="min-w-0">
              <div className="flex items-start gap-5">
                <Link href={bookHref} className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  {/* eslint-disable-next-line @next/next/no-img-element -- small static cover */}
                  <img
                    src={hub.bookCover}
                    alt="Digital Thug Life book cover"
                    width={96}
                    height={154}
                    className="h-[154px] w-24 rounded-lg object-cover shadow-[0_16px_36px_-12px_rgba(255,45,61,.6)] ring-1 ring-white/10"
                  />
                </Link>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#FF6B76]">Free book</p>
                  <h2 className="mt-1 text-[1.75rem] font-semibold tracking-[-0.02em] sm:text-[2rem]">{hub.bookTitle}</h2>
                  <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{hub.bookLine}</p>
                </div>
              </div>
              <ul className="mt-6 divide-y divide-hairline border-y border-hairline">
                {bookCases.slice(0, 3).map((c) => (
                  <li key={c.slug}>
                    <Link href={c.href} className="group flex items-center gap-4 py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                      <span className="w-14 shrink-0 text-sm tabular-nums text-muted-dim">Case {c.n}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-foreground group-hover:text-primary-soft">{c.title}</span>
                        <span className="block truncate text-sm text-muted">{c.scam}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <Link href={bookCases[0]!.href} className="inline-flex items-center gap-1.5 font-medium text-primary-soft hover:underline">
                  {hub.bookRead}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
                <Link href={bookHref} className="text-muted hover:text-foreground">{hub.bookAll}</Link>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
