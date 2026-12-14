import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Headphones } from "lucide-react";

import { Container } from "@/components/layout/container";
import { AudioEpisode } from "@/components/books/audio-episode";
import { RememberProgress } from "@/components/books/remember-progress";
import { ShareButton } from "@/components/books/share-button";
import { audioEpisodes, audioHref, findAudio } from "@/content/books/audio";
import { findBook, partHref } from "@/content/books";
import { clock } from "@/lib/books/audio-sync";
import { toolMetadata } from "@/lib/seo";

type Params = { params: Promise<{ book: string; caseSlug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => audioEpisodes.map((a) => ({ book: a.book, caseSlug: a.caseSlug }));

function load(bookSlug: string, caseSlug: string) {
  const book = findBook(bookSlug);
  const bookCase = book?.cases.find((c) => c.slug === caseSlug);
  const ep = findAudio(bookSlug, caseSlug);
  return book && bookCase && ep ? { book, bookCase, ep } : null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await params;
  const f = load(p.book, p.caseSlug);
  if (!f) return {};
  return toolMetadata({
    title: `Case ${f.bookCase.n}: ${f.bookCase.title} — Audio Episode (Hindi) | ${f.book.title}`,
    description: `Suno: ${f.bookCase.hook} ${Math.round(f.ep.durationSec / 60)} minute ka free audio episode, saath mein poora text.`,
    path: audioHref(f.book.slug, f.bookCase.slug),
  });
}

export default async function AudioPage({ params }: Params) {
  const p = await params;
  const f = load(p.book, p.caseSlug);
  if (!f) notFound();
  const { book, bookCase, ep } = f;
  const firstPart = bookCase.parts[0];

  return (
    <Container>
      <article className="mx-auto max-w-3xl pb-20 pt-10 lg:pb-28 lg:pt-14">
        <nav aria-label="Breadcrumb" className="font-mono text-xs text-muted-dim">
          <Link href="/books" className="rounded-sm hover:text-foreground">Free books</Link>
          <span aria-hidden="true"> / </span>
          <Link href={`/books/${book.slug}`} className="rounded-sm hover:text-foreground">{book.title}</Link>
          <span aria-hidden="true"> / </span>
          <span className="text-muted">Case {bookCase.n} · Audio</span>
        </nav>

        <header className="mt-6">
          <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-[#FF8A94]">
            <Headphones aria-hidden="true" className="size-4" /> Audio episode · {clock(ep.durationSec)} · हिंदी
          </p>
          <h1 className="mt-3 text-[2rem] font-semibold leading-[1.15] tracking-[-0.02em] sm:text-[2.75rem]">
            Case {bookCase.n}: <span lang="hi">{bookCase.titleHi}</span>
          </h1>
          <p lang="hi" className="mt-3 text-lg text-foreground/90">{bookCase.hookHi}</p>
          <p className="mt-4 text-sm leading-relaxed text-muted-dim">
            Play dabao aur saath mein padho — jo line boli ja rahi hai wo chamakti rahegi. Kisi bhi line pe tap karo, wahin se sunna shuru.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 text-sm">
            {ep.youtubeId ? (
              <a
                href={`https://www.youtube.com/watch?v=${ep.youtubeId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-foreground hover:bg-white/10"
              >
                YouTube pe video dekho <ArrowRight aria-hidden="true" className="size-4" />
              </a>
            ) : null}
            {firstPart ? (
              <Link href={partHref(book, bookCase, firstPart)} className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-foreground hover:bg-white/10">
                Poori kahani padho <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            ) : null}
          </div>
        </header>

        <div className="mt-5">
          <ShareButton path={audioHref(book.slug, bookCase.slug)} text={`🎧 ${book.title} — Case ${bookCase.n}: ${bookCase.titleHi}. Free audio episode, saath mein poori kahani. Suno:`} label="Dost ko bhejo" />
        </div>

        <RememberProgress book={book.slug} caseN={bookCase.n} caseSlug={bookCase.slug} kind="audio" href={audioHref(book.slug, bookCase.slug)} label={`Case ${bookCase.n} · Audio episode`} />
        <div className="mt-8">
          <AudioEpisode src={ep.src} segments={ep.segments} durationSec={ep.durationSec} />
        </div>

        <div className="mt-10 rounded-2xl border border-white/10 p-5">
          <p className="font-semibold text-foreground">Pasand aaya? Apne parivaar aur doston ko bhejo.</p>
          <p className="mt-1 text-sm text-muted">Ek share kisi ko scam se bacha sakta hai.</p>
          <div className="mt-4">
            <ShareButton path={audioHref(book.slug, bookCase.slug)} text={`🎧 ${book.title} — Case ${bookCase.n}: ${bookCase.titleHi}. Free audio episode, saath mein poori kahani. Suno:`} label="Share karo" />
          </div>
        </div>

        <p className="mt-10 text-sm leading-relaxed text-muted-dim">{book.disclaimer}</p>
        <p className="mt-3 text-sm text-muted">
          Fraud ho jaye to turant <strong className="text-foreground">1930</strong> pe call karo aur{" "}
          <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="text-primary-soft underline-offset-4 hover:underline">cybercrime.gov.in</a> pe shikayat karo.
        </p>
        <p className="mt-10 text-center text-xs text-muted-dim">{book.title} · {book.season} · Written by {book.author} · Voice: AI ({ep.voice}, ElevenLabs)</p>
      </article>
    </Container>
  );
}
