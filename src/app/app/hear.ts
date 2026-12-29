"use client";

/**
 * S149, S153: the browser's own voice: it says a step aloud. AQVIK speaks and
 * never listens. Nothing here throws or rejects: a browser with no voice says
 * nothing, and the same words are on the page.
 */
import { hasVoiceFor, localeOf, type Spoken, type Voice } from "@/lib/app/spoken";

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
