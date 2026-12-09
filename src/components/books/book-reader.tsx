"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Headphones, Pause, Play, ScrollText, Square } from "lucide-react";

import type { ListenLabels } from "@/content/books";

import { logEvent } from "@/lib/events";
import { cn } from "@/lib/utils";

export type ReaderPage = { title: string; closing: boolean; content: React.ReactNode; speech?: string[] };

const MODE_KEY = "aqvik-book-mode";

/**
 * Book mode turns one page at a time (buttons, arrow keys or a swipe) with a page-turn animation;
 * scroll mode shows every page in one column. Every page is in the HTML in both modes, so search
 * engines and screen readers get the whole text.
 */
export type ReaderLabels = { page: string; lesson: string; next: string; prev: string; bookMode: string; scrollMode: string };

const DEFAULT_LABELS: ReaderLabels = { page: "Page", lesson: "Seekh", next: "Agla page", prev: "Pichhla page", bookMode: "Book", scrollMode: "Scroll" };

export function BookReader({
  pages,
  next,
  prev,
  labels = DEFAULT_LABELS,
  voice,
}: {
  pages: ReaderPage[];
  next?: { href: string; label: string };
  prev?: { href: string; label: string };
  labels?: ReaderLabels;
  /** Read aloud with the browser's own voice (free, nothing leaves the device). */
  voice?: { lang: string; labels: ListenLabels };
}) {
  const [mode, setMode] = React.useState<"book" | "scroll">("book");
  const [index, setIndex] = React.useState(0);
  const [turn, setTurn] = React.useState<"next" | "prev" | null>(null);
  const top = React.useRef<HTMLDivElement>(null);
  const touchX = React.useRef<number | null>(null);
  const last = pages.length - 1;

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(MODE_KEY);
      if (saved === "scroll" || saved === "book") setMode(saved);
    } catch {
      // storage can be blocked; book mode is fine
    }
    logEvent("book_part_opened");
  }, []);

  const chooseMode = (m: "book" | "scroll") => {
    setMode(m);
    try {
      window.localStorage.setItem(MODE_KEY, m);
    } catch {
      // ignore
    }
  };

  const go = React.useCallback(
    (to: number) => {
      if (to < 0 || to > last || to === index) return;
      setTurn(to > index ? "next" : "prev");
      setIndex(to);
      if (to === last) logEvent("book_part_finished");
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [index, last],
  );

  React.useEffect(() => {
    if (mode !== "book") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /input|textarea|select/i.test(e.target.tagName)) return;
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, index, go]);

  const listen = useListen(pages, voice?.lang, index, mode, go);

  const pageNumber = (i: number, p: ReaderPage) => (p.closing ? labels.lesson : `${labels.page} ${i + 1}`);

  return (
    <div ref={top} className="scroll-mt-24">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div role="group" aria-label="Reading mode" className="glass inline-flex rounded-full p-1 text-sm">
          {(["book", "scroll"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => chooseMode(m)}
              aria-pressed={mode === m}
              className={cn("inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors", mode === m ? "bg-white/15 text-foreground" : "text-muted hover:text-foreground")}
            >
              {m === "book" ? <BookOpen aria-hidden="true" className="size-4" /> : <ScrollText aria-hidden="true" className="size-4" />}
              {m === "book" ? labels.bookMode : labels.scrollMode}
            </button>
          ))}
        </div>
        {mode === "book" ? (
          <p className="font-mono text-xs text-muted-dim" aria-live="polite">
            {index + 1} / {pages.length}
          </p>
        ) : null}
      </div>

      {voice && listen.supported ? <ListenBar listen={listen} labels={voice.labels} /> : null}

      <div
        className={cn(mode === "book" && "[perspective:1600px]")}
        onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
        onTouchEnd={(e) => {
          if (mode !== "book" || touchX.current === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
          if (Math.abs(dx) > 60) go(dx < 0 ? index + 1 : index - 1);
          touchX.current = null;
        }}
      >
        {pages.map((p, i) => (
          <section
            key={i}
            data-page={i}
            aria-label={`${pageNumber(i, p)}: ${p.title}`}
            hidden={mode === "book" && i !== index}
            className={cn(
              "book-page glass relative rounded-2xl px-5 py-8 sm:px-10 sm:py-12",
              mode === "scroll" && "mb-6",
              mode === "book" && i === index && turn === "next" && "animate-[page-in-next_.45s_ease-out]",
              mode === "book" && i === index && turn === "prev" && "animate-[page-in-prev_.45s_ease-out]",
            )}
          >
            <p className="font-mono text-[0.6875rem] uppercase tracking-[0.2em] text-muted-dim">{pageNumber(i, p)}</p>
            <h2 className="mt-2 text-display-sm">{p.title}</h2>
            <div className="mt-6 space-y-4 text-[1.0625rem] leading-[1.8] text-[#D9D9E0]">{p.content}</div>
            {mode === "book" ? <p className="mt-10 text-center font-mono text-xs text-muted-dim">— {i + 1} —</p> : null}
          </section>
        ))}
      </div>

      <nav aria-label="Pages" className="mt-6 flex items-center justify-between gap-3">
        {mode === "book" && index > 0 ? (
          <button type="button" onClick={() => go(index - 1)} className="glass inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm text-foreground hover:bg-white/10">
            <ArrowLeft aria-hidden="true" className="size-4" /> {labels.prev}
          </button>
        ) : prev ? (
          <Link href={prev.href} className="glass inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm text-foreground hover:bg-white/10">
            <ArrowLeft aria-hidden="true" className="size-4" /> {prev.label}
          </Link>
        ) : (
          <span />
        )}
        {mode === "book" && index < last ? (
          <button type="button" onClick={() => go(index + 1)} className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
            {labels.next} <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        ) : next ? (
          <Link href={next.href} className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
            {next.label} <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}

const RATES = [1, 1.25, 0.85] as const;

type Listen = {
  supported: boolean;
  state: "off" | "playing" | "paused";
  rate: number;
  start: () => void;
  pause: () => void;
  stop: () => void;
  cycleRate: () => void;
};

/**
 * Reads the pages aloud with window.speechSynthesis, piece by piece, from the page on screen.
 * In book mode it turns the page when a page is done; in scroll mode it scrolls to it. Pause is
 * a stop that remembers the piece, because pause/resume is unreliable on Android Chrome.
 */
function useListen(pages: ReaderPage[], lang: string | undefined, index: number, mode: "book" | "scroll", go: (to: number) => void): Listen {
  const [supported, setSupported] = React.useState(false);
  const [state, setState] = React.useState<Listen["state"]>("off");
  const [rate, setRate] = React.useState<number>(1);
  const pos = React.useRef({ page: 0, piece: 0 });
  const run = React.useRef(0);
  const voiceRef = React.useRef<SpeechSynthesisVoice | null>(null);
  const turningTo = React.useRef<number | null>(null);
  const rateRef = React.useRef(rate);
  rateRef.current = rate;
  // speak() re-calls itself from onend, so it reads these through refs to never act on a stale page
  const live = React.useRef({ index, mode, go, pages, lang });
  live.current = { index, mode, go, pages, lang };

  React.useEffect(() => {
    if (!lang || typeof window === "undefined" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    setSupported(true);
    const pick = () => {
      const vs = window.speechSynthesis.getVoices();
      const base = lang.split("-")[0]!;
      voiceRef.current =
        vs.find((v) => v.lang.replace("_", "-") === lang) ??
        vs.find((v) => v.lang.toLowerCase().startsWith(base + "-") && /IN$/i.test(v.lang)) ??
        vs.find((v) => v.lang.toLowerCase().startsWith(base)) ??
        null;
    };
    pick();
    window.speechSynthesis.addEventListener?.("voiceschanged", pick);
    const stopAll = () => window.speechSynthesis.cancel();
    window.addEventListener("pagehide", stopAll);
    return () => {
      // invalidate any queued onend so nothing speaks after the reader is gone
      // eslint-disable-next-line react-hooks/exhaustive-deps
      run.current++;
      window.speechSynthesis.removeEventListener?.("voiceschanged", pick);
      window.removeEventListener("pagehide", stopAll);
      window.speechSynthesis.cancel();
    };
  }, [lang]);

  const speak = React.useCallback((page: number, piece: number) => {
    const synth = window.speechSynthesis;
    const { pages: ps, lang: l, mode: m, go: turn, index: shown } = live.current;
    const my = ++run.current;
    synth.cancel();
    let p = page;
    let k = piece;
    while (p < ps.length && k >= (ps[p]?.speech?.length ?? 0)) {
      p++;
      k = 0;
    }
    if (p >= ps.length) {
      pos.current = { page: 0, piece: 0 };
      setState("off");
      return;
    }
    if (m === "book" && p !== shown) {
      turningTo.current = p;
      turn(p);
    } else if (m === "scroll" && p !== pos.current.page) {
      document.querySelector(`[data-page="${p}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    pos.current = { page: p, piece: k };
    const u = new SpeechSynthesisUtterance(ps[p]!.speech![k]!);
    u.lang = l!;
    if (voiceRef.current) u.voice = voiceRef.current;
    u.rate = rateRef.current;
    u.onend = () => {
      if (run.current === my) speak(p, k + 1);
    };
    u.onerror = (e) => {
      if (run.current !== my || e.error === "interrupted" || e.error === "canceled") return;
      setState("off");
    };
    setState("playing");
    // Chrome drops an utterance queued in the same tick as cancel()
    setTimeout(() => {
      if (run.current === my) synth.speak(u);
    }, 60);
  }, []);

  // The reader turned the page by hand while listening: read from the top of that page.
  React.useEffect(() => {
    if (turningTo.current === index) {
      turningTo.current = null;
      return;
    }
    if (state === "playing" && mode === "book" && pos.current.page !== index) speak(index, 0);
    else if (state === "paused" && mode === "book") pos.current = { page: index, piece: 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  return {
    supported,
    state,
    rate,
    start: () => {
      if (state === "off") {
        logEvent("book_listen_started");
        speak(mode === "book" ? index : 0, 0);
      } else speak(pos.current.page, pos.current.piece);
    },
    pause: () => {
      run.current++;
      window.speechSynthesis.cancel();
      setState("paused");
    },
    stop: () => {
      run.current++;
      window.speechSynthesis.cancel();
      pos.current = { page: 0, piece: 0 };
      setState("off");
    },
    cycleRate: () => {
      const next = RATES[(RATES.indexOf(rate as (typeof RATES)[number]) + 1) % RATES.length]!;
      setRate(next);
      rateRef.current = next;
      if (state === "playing") speak(pos.current.page, pos.current.piece);
    },
  };
}

function ListenBar({ listen, labels }: { listen: Listen; labels: ListenLabels }) {
  const playing = listen.state === "playing";
  return (
    <div className="glass mb-6 flex flex-wrap items-center gap-2 rounded-2xl p-2 pl-4">
      <Headphones aria-hidden="true" className="size-4 text-primary" />
      <button
        type="button"
        onClick={playing ? listen.pause : listen.start}
        className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
      >
        {playing ? <Pause aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-4" />}
        {playing ? labels.pause : listen.state === "paused" ? labels.resume : labels.listen}
      </button>
      {listen.state !== "off" ? (
        <button type="button" onClick={listen.stop} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-muted hover:bg-white/10 hover:text-foreground">
          <Square aria-hidden="true" className="size-3.5" /> {labels.stop}
        </button>
      ) : null}
      <button
        type="button"
        onClick={listen.cycleRate}
        aria-label={`${labels.speed} ${listen.rate}x`}
        className="rounded-full px-3 py-2 font-mono text-xs text-muted hover:bg-white/10 hover:text-foreground"
      >
        {listen.rate}x
      </button>
      <p className="basis-full px-1 pb-1 text-xs text-muted-dim sm:ml-auto sm:basis-auto sm:pb-0">{labels.note}</p>
    </div>
  );
}
