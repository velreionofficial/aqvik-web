"use client";

/**
 * The "Listen" button (S83): tap, and the browser reads the figures on the
 * page aloud, in Hindi or English. Tap again and it stops.
 *
 * It uses the browser's own speech (Web Speech API): nothing is sent
 * anywhere to be spoken. A browser that cannot speak shows no button - a
 * button that does nothing teaches people not to press buttons.
 */
import { useCallback, useEffect, useState } from "react";

import { hasVoiceFor, localeOf, voiceFrom, type Spoken, type Voice } from "@/lib/app/spoken";

const KEY = "aqvik.voice";

export function ListenButton({ what }: { what: () => Spoken }) {
  const [ready, setReady] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voice, setVoice] = useState<Voice>("hi");

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    setReady(true);
    try { setVoice(voiceFrom(window.localStorage.getItem(KEY))); } catch { /* private mode: Hindi */ }
    // Leaving the page stops the voice.
    return () => { try { window.speechSynthesis.cancel(); } catch { /* nothing was being said */ } };
  }, []);

  const choose = useCallback((next: Voice) => {
    setVoice(next);
    try { window.localStorage.setItem(KEY, next); } catch { /* not kept this time */ }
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
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={press} aria-pressed={speaking}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-hairline px-4 py-2 text-sm font-medium text-foreground">
        <span aria-hidden="true">{speaking ? "■" : "🔊"}</span>
        {speaking ? (voice === "hi" ? "रोकें" : "Stop") : (voice === "hi" ? "सुनें" : "Listen")}
      </button>
      <div className="flex overflow-hidden rounded-full border border-hairline text-xs" role="group" aria-label="Voice language">
        {(["hi", "en"] as const).map((v) => (
          <button key={v} type="button" onClick={() => choose(v)} aria-pressed={voice === v}
            className={`px-3 py-2 ${voice === v ? "bg-primary/15 text-foreground" : "text-muted"}`}>
            {v === "hi" ? "हिंदी" : "English"}
          </button>
        ))}
      </div>
    </div>
  );
}
