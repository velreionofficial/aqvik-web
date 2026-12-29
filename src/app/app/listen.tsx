"use client";

/**
 * The "Listen" button (S83): tap, and the browser reads the figures on the
 * page aloud, in the page's own language (S109): Hindi, or English. Tap again
 * and it stops.
 *
 * It uses the browser's own speech (Web Speech API): nothing is sent
 * anywhere to be spoken. A browser that cannot speak shows no button - a
 * button that does nothing teaches people not to press buttons.
 */
import { Square, Volume2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { hasVoiceFor, localeOf, type Spoken, type Voice } from "@/lib/app/spoken";
import type { Lang } from "@/lib/app/words";

export function ListenButton({ what, lang }: { what: () => Spoken; lang: Lang }) {
  const [ready, setReady] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const voice: Voice = lang === "en" ? "en" : "hi";

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    setReady(true);
    // Leaving the page stops the voice.
    return () => { try { window.speechSynthesis.cancel(); } catch { /* nothing was being said */ } };
  }, []);

  const press = useCallback(() => {
    const synth = window.speechSynthesis;
    if (speaking) { synth.cancel(); setSpeaking(false); return; }
    // No Hindi voice in this browser: English is said rather than Hindi words read letter by letter.
    const use: Voice = voice === "hi" && !hasVoiceFor(synth.getVoices(), "hi") ? "en" : voice;
    const text = what()[use];
    if (!text) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = localeOf(use);
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    synth.cancel();
    setSpeaking(true);
    synth.speak(utterance);
  }, [speaking, voice, what]);

  if (!ready) return null;

  return (
      <button type="button" onClick={press} aria-pressed={speaking}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-hairline px-4 py-2 text-sm font-medium text-foreground">
        {speaking ? <Square aria-hidden="true" className="size-4 text-primary" /> : <Volume2 aria-hidden="true" className="size-4 text-primary" />}
        {speaking ? { en: "Stop", hn: "Roko", hi: "रोकें" }[lang] : { en: "Listen", hn: "Suno", hi: "सुनें" }[lang]}
      </button>
  );
}
