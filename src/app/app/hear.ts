"use client";

/**
 * S149: the browser's own speech, both ways: it says a question aloud, and
 * hears one answer. AQVIK gets only the words. The sound goes to the
 * browser's speech service (Google's in Chrome, Microsoft's in Edge) and
 * never to AQVIK; nothing is recorded or kept.
 *
 * Nothing here throws or rejects: a browser that cannot do it says so, and
 * the page is used by typing and pressing instead.
 */
import { hasVoiceFor, localeOf, type Spoken, type Voice } from "@/lib/app/spoken";

interface HeardEvent { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }
interface Recogniser {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((e: HeardEvent) => void) | null; onerror: ((e: { error?: string }) => void) | null; onend: (() => void) | null;
  start: () => void; abort: () => void;
}
const maker = (): (new () => Recogniser) | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recogniser; webkitSpeechRecognition?: new () => Recogniser };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
export const canHear = (): boolean => maker() !== null;

export type Heard = { text: string; why?: undefined } | { text: ""; why: "silence" | "denied" | "failed" };
let now: { engine: Recogniser; drop: () => void } | null = null;

/** Hears one answer: its words, or why there are none. `onPartial`: the words so far. */
export function hearOnce(o: { locale: string; onPartial: (text: string) => void }): Promise<Heard> {
  stopHearing();
  const Make = maker(); if (!Make) return Promise.resolve({ text: "", why: "failed" });
  return new Promise<Heard>((resolve) => {
    let last = ""; let settled = false; const engine = new Make();
    const finish = (h: Heard) => { if (settled) return; settled = true; clearTimeout(guard); if (now?.engine === engine) now = null; resolve(h); };
    const words = (): Heard => (last ? { text: last } : { text: "", why: "silence" });
    // An engine that never says it ended must not leave the page listening for ever.
    const guard = setTimeout(() => { try { engine.abort(); } catch { /* not running */ } finish(words()); }, 20_000);
    now = { engine, drop: () => finish({ text: "", why: "silence" }) };
    engine.lang = o.locale; engine.interimResults = true; engine.continuous = false; engine.maxAlternatives = 1;
    engine.onresult = (e) => {
      if (settled) return;
      const parts = Array.from(e.results).map((r) => r[0]?.transcript ?? "");
      // On Android each part repeats the ones before it; elsewhere they follow one another.
      const text = (/Android/i.test(navigator.userAgent) ? parts[parts.length - 1] ?? "" : parts.join(" ")).replace(/\s+/g, " ").trim();
      if (text) { last = text; o.onPartial(text); }
      if (text && Array.from(e.results).every((r) => r.isFinal)) finish({ text });
    };
    engine.onerror = (e) => { const c = e.error ?? ""; finish(last ? { text: last } : { text: "", why: c === "not-allowed" || c === "service-not-allowed" || c === "audio-capture" ? "denied" : c === "no-speech" || c === "aborted" ? "silence" : "failed" }); };
    engine.onend = () => finish(words());
    try { engine.start(); } catch { finish({ text: "", why: "failed" }); }
  });
}
/** Stops; what was being heard is thrown away. */
export function stopHearing(): void { const n = now; now = null; if (!n) return; n.drop(); try { n.engine.abort(); } catch { /* it had ended */ } }

export const canSay = (): boolean => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
/** Kept here while it is said: Chrome forgets to report the end of one nobody holds. */
let saying: SpeechSynthesisUtterance | null = null;
/** Says it, and answers when it has been said, was stopped, or could not be. */
export function sayAloud(what: Spoken, wanted: Voice): Promise<void> {
  if (!canSay()) return Promise.resolve();
  const synth = window.speechSynthesis; const voice: Voice = wanted === "hi" && !hasVoiceFor(synth.getVoices(), "hi") ? "en" : wanted;
  const text = what[voice].trim(); synth.cancel(); if (!text) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(text); saying = u; u.lang = localeOf(voice); u.rate = 0.95;
    const guard = setTimeout(() => done(), Math.min(60_000, 5_000 + text.length * 120));
    const done = () => { clearTimeout(guard); if (saying === u) saying = null; resolve(); };
    u.onend = done; u.onerror = done; synth.speak(u);
  });
}
export function hush(): void { if (canSay()) window.speechSynthesis.cancel(); }
