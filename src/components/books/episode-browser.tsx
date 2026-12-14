"use client";

/* eslint-disable @next/next/no-img-element -- static episode art in /public, sized by CSS */
import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, Headphones, Lock, Play, RotateCcw } from "lucide-react";

import { LANG_KEY, loadProgress, type BookProgress } from "@/lib/books/progress";
import { cn } from "@/lib/utils";

type Lang = "hinglish" | "hindi";
export type EpisodePart = { n: number; title: string; titleHi: string; href: string; hrefHi: string | null };
export type Episode = {
  n: number;
  slug: string;
  title: string;
  titleHi: string;
  scam: string;
  hook: string;
  hookHi: string;
  art: string;
  parts: EpisodePart[];
  audio: { href: string; duration: string } | null;
};

const T = {
  hinglish: { episodes: "Episodes", ep: "Case", listen: "Suno", read: "Padho", parts: (n: number) => `${n} parts`, part: "Part", soon: "Jald aa raha hai", newEp: "Naya" },
  hindi: { episodes: "एपिसोड", ep: "केस", listen: "सुनें", read: "पढ़ें", parts: (n: number) => `${n} भाग`, part: "भाग", soon: "जल्द आ रहा है", newEp: "नया" },
} as const;

const readHref = (e: Episode, lang: Lang) => (lang === "hindi" ? e.parts[0]?.hrefHi ?? e.parts[0]?.href : e.parts[0]?.href) ?? "#";

/** The reader's saved language and last-opened episode. Both live only in this browser. */
function useSaved(book: string) {
  const [lang, setLang] = useState<Lang>("hinglish");
  const [last, setLast] = useState<BookProgress | null>(null);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(LANG_KEY) === "hindi") setLang("hindi");
    } catch {
      // no storage: stay on Hinglish
    }
    setLast(loadProgress(book));
  }, [book]);
  const pick = (l: Lang) => {
    setLang(l);
    try {
      window.localStorage.setItem(LANG_KEY, l);
    } catch {
      // not remembered; the choice still applies on this page
    }
  };
  return { lang, pick, last };
}

/** Continue card for the hero: shows only once the reader has opened an episode before. */
export function ContinueWatching({ book, episodes }: { book: string; episodes: Episode[] }) {
  const { last } = useSaved(book);
  if (!last) return null;
  const ep = episodes.find((e) => e.slug === last.caseSlug);
  if (!ep) return null;
  return (
    <Link
      href={last.href}
      className="group mt-5 flex w-full max-w-md items-center gap-4 rounded-2xl bg-black/45 p-3 pr-5 ring-1 ring-white/15 backdrop-blur-md transition-colors hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <img src={ep.art} alt="" className="aspect-video w-24 shrink-0 rounded-lg object-cover" />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#FF8A94]"><RotateCcw aria-hidden="true" className="size-3.5" /> Wahin se aage badho</span>
        <span className="mt-0.5 block truncate font-semibold text-foreground">{last.label}</span>
        <span className="block text-xs text-muted">{last.kind === "audio" ? "Audio episode" : ep.title}</span>
      </span>
    </Link>
  );
}

/** The season's episode list, like a streaming app: artwork, number, hook, and one tap to start. */
export function EpisodeBrowser({ book, season, episodes, upcoming, newest }: { book: string; season: string; episodes: Episode[]; upcoming: { n: number; title: string; scam: string }[]; newest: number | null }) {
  const { lang, pick } = useSaved(book);
  const t = T[lang];
  const hi = lang === "hindi";

  return (
    <section aria-labelledby="episodes-heading" className="mt-14">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 id="episodes-heading" className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl" lang={hi ? "hi" : undefined}>{t.episodes}</h2>
          <p className="mt-1 text-sm text-muted">{season} · {episodes.length} {hi ? "केस" : "cases"}</p>
        </div>
        <div role="group" aria-label="Language / भाषा" className="glass inline-flex rounded-full p-1 text-sm">
          {(["hinglish", "hindi"] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => pick(l)}
              aria-pressed={lang === l}
              lang={l === "hindi" ? "hi" : undefined}
              className={cn("rounded-full px-4 py-1.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", lang === l ? "bg-white text-black" : "text-muted hover:text-foreground")}
            >
              {l === "hindi" ? "हिंदी" : "Hinglish"}
            </button>
          ))}
        </div>
      </div>

      <ol className="divide-y divide-white/[0.07]">
        {episodes.map((e) => {
          const primary = e.audio?.href ?? readHref(e, lang);
          const title = hi ? e.titleHi : e.title;
          return (
            <li key={e.slug} className="py-6 first:pt-6">
              <div className="flex gap-4 sm:gap-6">
                <Link
                  href={primary}
                  aria-label={`${t.ep} ${e.n}: ${title} — ${e.audio ? t.listen : t.read}`}
                  className="group relative aspect-video w-[9.5rem] shrink-0 overflow-hidden rounded-xl bg-white/5 ring-1 ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:w-72"
                >
                  <img src={e.art} alt="" loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                  <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                  <span aria-hidden="true" className="absolute bottom-1 left-2.5 font-semibold leading-none tracking-[-0.06em] text-white/90 [text-shadow:0_2px_12px_rgba(0,0,0,.8)] text-[2.75rem] sm:text-[4.5rem]">{e.n}</span>
                  <span aria-hidden="true" className="absolute left-1/2 top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black opacity-90 shadow-lg transition group-hover:scale-110 sm:size-14">
                    {e.audio ? <Play className="ml-0.5 size-5 fill-current sm:size-6" /> : <BookOpen className="size-5 sm:size-6" />}
                  </span>
                  {e.audio ? <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[0.6875rem] text-white">{e.audio.duration}</span> : null}
                  {newest === e.n ? <span className="absolute left-1.5 top-1.5 rounded-md bg-[#FF3B52] px-1.5 py-0.5 text-[0.6875rem] font-bold uppercase tracking-wide text-white" lang={hi ? "hi" : undefined}>{t.newEp}</span> : null}
                </Link>
                <div className="min-w-0 flex-1 sm:pt-1">
                  <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#FF8A94]" lang={hi ? "hi" : undefined}>{t.ep} {e.n}</p>
                  <h3 className="mt-1 text-lg font-semibold leading-snug text-foreground sm:text-2xl" lang={hi ? "hi" : undefined}>
                    <Link href={primary} className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{title}</Link>
                  </h3>
                  {hi ? null : <p className="mt-1 line-clamp-1 text-sm text-muted">{e.scam}</p>}
                  <p className="mt-3 hidden max-w-measure text-[0.9375rem] leading-relaxed text-foreground/85 sm:line-clamp-2 sm:block" lang={hi ? "hi" : undefined}>{hi ? e.hookHi : e.hook}</p>
                </div>
              </div>
              <p className="mt-3 line-clamp-3 text-[0.9375rem] leading-relaxed text-foreground/85 sm:hidden" lang={hi ? "hi" : undefined}>{hi ? e.hookHi : e.hook}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2 sm:pl-[19.5rem]">
                {e.audio ? (
                  <Link href={e.audio.href} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background">
                    <Headphones aria-hidden="true" className="size-4" /> <span lang={hi ? "hi" : undefined}>{t.listen}</span> · {e.audio.duration}
                  </Link>
                ) : null}
                <Link href={readHref(e, lang)} className={cn("inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", e.audio ? "glass text-foreground hover:bg-white/10" : "bg-primary text-primary-foreground hover:opacity-90")}>
                  <BookOpen aria-hidden="true" className="size-4" /> <span lang={hi ? "hi" : undefined}>{t.read}</span>
                </Link>
                <span className="ml-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                  {e.parts.map((p) => (
                    <Link key={p.n} href={hi && p.hrefHi ? p.hrefHi : p.href} className="rounded-sm text-muted underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" lang={hi ? "hi" : undefined}>
                      {t.part} {p.n}: {hi ? p.titleHi : p.title}
                    </Link>
                  ))}
                </span>
              </div>
            </li>
          );
        })}
        {upcoming.map((u) => (
          <li key={u.n} className="flex items-center gap-4 py-6 opacity-60 sm:gap-6">
            <div className="flex aspect-video w-[9.5rem] shrink-0 items-center justify-center rounded-xl border border-dashed border-white/15 sm:w-72"><Lock aria-hidden="true" className="size-5 text-muted-dim" /></div>
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted-dim">{t.ep} {u.n}</p>
              <p className="mt-1 font-semibold text-foreground">{u.title}</p>
              <p className="text-sm text-muted">{u.scam} · {t.soon}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
