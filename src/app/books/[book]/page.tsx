/* eslint-disable @next/next/no-img-element -- static artwork in /public, sized by CSS */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, Headphones, Play } from "lucide-react";

import { Container } from "@/components/layout/container";
import { BookCover } from "@/components/books/book-cover";
import { ContinueWatching, EpisodeBrowser, type Episode } from "@/components/books/episode-browser";
import { books, findBook, partHref, type Book } from "@/content/books";
import { audioHref, findAudio } from "@/content/books/audio";
import { clock } from "@/lib/books/audio-sync";
import { toolMetadata } from "@/lib/seo";

type Params = { params: Promise<{ book: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => books.map((b) => ({ book: b.slug }));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const book = findBook((await params).book);
  if (!book) return {};
  return toolMetadata({ title: `${book.title} (${book.season}) — Free Book by ${book.author}`, description: book.description, path: `/books/${book.slug}` });
}

/** Everything the client list needs, as plain data. */
function episodesOf(book: Book): Episode[] {
  return book.cases.map((c) => {
    const audio = findAudio(book.slug, c.slug);
    return {
      n: c.n,
      slug: c.slug,
      title: c.title,
      titleHi: c.titleHi,
      scam: c.scam,
      hook: c.hook,
      hookHi: c.hookHi,
      art: `/books/${book.slug}/${c.art}.webp`,
      parts: c.parts.map((p) => ({ n: p.n, title: p.title, titleHi: p.titleHi, href: partHref(book, c, p), hrefHi: p.files.hindi ? partHref(book, c, p, "hindi") : null })),
      audio: audio ? { href: audioHref(book.slug, c.slug), duration: clock(audio.durationSec) } : null,
    };
  });
}

export default async function BookPage({ params }: Params) {
  const book = findBook((await params).book);
  if (!book) notFound();
  const episodes = episodesOf(book);
  const first = episodes[0];
  const withAudio = episodes.filter((e) => e.audio);
  const newest = withAudio.at(-1) ?? null;
  const featured = newest ?? first;

  return (
    <Container>
      <div className="pb-20 pt-8 lg:pb-28 lg:pt-12">
        <nav aria-label="Breadcrumb" className="font-mono text-xs text-muted-dim">
          <Link href="/books" className="rounded-sm hover:text-foreground">Free books</Link>
          <span aria-hidden="true"> / </span>
          <span className="text-muted">{book.title}</span>
        </nav>

        {/* Hero: the series, with its newest episode as the backdrop */}
        <section aria-labelledby="series-title" className="relative mt-5 overflow-hidden rounded-3xl ring-1 ring-white/10">
          {featured ? <img src={featured.art} alt="" className="absolute inset-0 size-full object-cover object-center" /> : null}
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/10" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/50 to-transparent" />
          <div className="relative grid grid-cols-1 items-end gap-8 px-5 pb-7 pt-40 sm:px-10 sm:pb-10 sm:pt-56 md:grid-cols-[minmax(0,1fr)_11rem] lg:pt-64">
            <div className="min-w-0">
              <h1 id="series-title" className="text-[3rem] font-bold uppercase leading-[0.88] tracking-[-0.045em] text-white sm:text-[5.5rem]">
                {book.title.split(" ").map((w, i, all) => (
                  <span key={i} className={i === 1 && all.length > 2 ? "text-[#FF3B52]" : undefined}>{w}{i === 0 ? <br /> : i < all.length - 1 ? " " : null}</span>
                ))}
              </h1>
              <ul className="mt-5 flex flex-wrap gap-2 text-xs font-medium text-white/90">
                <li className="rounded-md bg-white/10 px-2.5 py-1 ring-1 ring-white/15">{book.season}</li>
                <li className="rounded-md bg-white/10 px-2.5 py-1 ring-1 ring-white/15">{episodes.length} cases</li>
                {withAudio.length ? <li className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 ring-1 ring-white/15"><Headphones aria-hidden="true" className="size-3.5" /> {withAudio.length} audio</li> : null}
                <li className="rounded-md bg-white/10 px-2.5 py-1 ring-1 ring-white/15">Hinglish + <span lang="hi">हिंदी</span></li>
                <li className="rounded-md bg-[#22E07A]/15 px-2.5 py-1 text-[#5EEAA4] ring-1 ring-[#22E07A]/30">Free</li>
              </ul>
              <p className="mt-4 max-w-xl text-lg text-foreground">{book.tagline}</p>
              <p lang="hi" className="mt-1 max-w-xl text-[0.9375rem] text-foreground/80">{book.taglineHi}</p>

              <div className="mt-6 flex flex-wrap gap-3">
                {first ? (
                  <Link href={first.audio?.href ?? first.parts[0]!.href} className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-black hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background">
                    <Play aria-hidden="true" className="size-5 fill-current" /> Case 1 se shuru karo
                  </Link>
                ) : null}
                {newest && newest.n !== 1 ? (
                  <Link href={newest.audio!.href} className="inline-flex items-center gap-2 rounded-full bg-white/15 px-5 py-3 font-semibold text-white ring-1 ring-white/20 backdrop-blur-md hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <span className="rounded bg-[#FF3B52] px-1.5 py-0.5 text-[0.6875rem] font-bold uppercase">Naya</span>
                    Case {newest.n}: <span lang="hi">{newest.titleHi}</span>
                  </Link>
                ) : null}
              </div>
              <ContinueWatching book={book.slug} episodes={episodes} />
            </div>
            <BookCover src={book.cover} title={book.title} priority className="hidden w-44 md:block" />
          </div>
        </section>

        <p className="mt-6 max-w-measure text-sm text-muted">
          <BookOpen aria-hidden="true" className="mr-1.5 inline size-4 align-[-3px] text-muted-dim" />
          Har case ek alag scam ki kahani hai — kahin se bhi shuru karo. Jin cases ke saath 🎧 hai, unhe sun bhi sakte ho, text saath-saath chalta hai.
        </p>

        <EpisodeBrowser book={book.slug} season={book.season} episodes={episodes} upcoming={book.upcoming} newest={newest?.n ?? null} />

        <div className="mt-14 rounded-2xl border border-white/10 p-5 sm:p-6">
          <p className="max-w-measure text-sm leading-relaxed text-muted-dim">{book.disclaimer}</p>
          <p className="mt-3 max-w-measure text-sm text-muted">
            Aapke saath online fraud ho jaye to turant <strong className="text-foreground">1930</strong> pe call karo aur{" "}
            <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="text-primary-soft underline-offset-4 hover:underline">cybercrime.gov.in</a> pe shikayat karo.
          </p>
        </div>
      </div>
    </Container>
  );
}
