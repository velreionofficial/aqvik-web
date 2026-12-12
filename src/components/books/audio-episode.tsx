"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";

import { clock, segmentAt, type AudioSegment } from "@/lib/books/audio-sync";
import { logEvent } from "@/lib/events";
import { cn } from "@/lib/utils";

const SPEEDS = [1, 1.25, 1.5] as const;

/** The audio episode player with a transcript that follows the voice. Tap any paragraph to jump there. */
export function AudioEpisode({ src, segments, durationSec }: { src: string; segments: AudioSegment[]; durationSec: number }) {
  const audio = useRef<HTMLAudioElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const played = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(durationSec);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [follow, setFollow] = useState(true);
  const current = segmentAt(segments, time);

  useEffect(() => {
    if (!follow || !playing || current < 0) return;
    const el = items.current[current];
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 280 || r.bottom > window.innerHeight - 80) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    }
  }, [current, follow, playing]);

  const toggle = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play();
    else a.pause();
  }, []);

  const seek = (t: number, play = false) => {
    const a = audio.current;
    if (!a) return;
    a.currentTime = Math.max(0, Math.min(t, duration - 0.1));
    setTime(a.currentTime);
    if (play && a.paused) void a.play();
  };

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1;
    setSpeed(next);
    if (audio.current) audio.current.playbackRate = next;
  };

  return (
    <div>
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={() => {
          setPlaying(true);
          if (!played.current) {
            played.current = true;
            logEvent("audio_episode_played");
          }
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) setDuration(e.currentTarget.duration);
          e.currentTarget.playbackRate = speed;
        }}
      />

      <div className="glass sticky top-[7.75rem] z-20 rounded-2xl bg-background/90 p-4 backdrop-blur-xl sm:p-5 md:top-[4.75rem]">
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => seek(time - 10)}
            aria-label="10 second peeche"
            className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-white/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <RotateCcw aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? "Roko" : "Suno"}
            className="grid size-14 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            {playing ? <Pause aria-hidden="true" className="size-6" /> : <Play aria-hidden="true" className="ml-0.5 size-6" />}
          </button>
          <button
            type="button"
            onClick={() => seek(time + 10)}
            aria-label="10 second aage"
            className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-white/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <RotateCw aria-hidden="true" className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <input
              type="range"
              min={0}
              max={Math.round(duration)}
              step={1}
              value={Math.min(Math.round(time), Math.round(duration))}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Kahan se sunna hai"
              aria-valuetext={`${clock(time)} / ${clock(duration)}`}
              className="w-full accent-[var(--color-primary,#38E1F5)]"
            />
            <div className="mt-1 flex justify-between font-mono text-xs tabular-nums text-muted-dim">
              <span>{clock(time)}</span>
              <span>{clock(duration)}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={cycleSpeed}
            aria-label={`Speed ${speed}x, badlo`}
            className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 font-mono text-xs tabular-nums text-foreground hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {speed}x
          </button>
        </div>
        <label className="mt-3 flex w-fit cursor-pointer items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} className="accent-[var(--color-primary,#38E1F5)]" />
          Awaaz ke saath text bhi aage chale
        </label>
      </div>

      <ol lang="hi" className="mt-8 space-y-1">
        {segments.map((s, i) => (
          <li key={s.t} ref={(el) => { items.current[i] = el; }}>
            <button
              type="button"
              onClick={() => seek(s.t, true)}
              aria-current={i === current ? "true" : undefined}
              className={cn(
                "group grid w-full grid-cols-[3.25rem_minmax(0,1fr)] gap-3 rounded-xl border-l-2 px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:px-4",
                i === current ? "border-primary bg-white/[0.06]" : "border-transparent hover:bg-white/[0.03]",
              )}
            >
              <span className="pt-1 font-mono text-xs tabular-nums text-muted-dim group-hover:text-primary-soft">{clock(s.t)}</span>
              <span
                className={cn(
                  "whitespace-pre-line text-[1.0625rem] leading-[1.75]",
                  i === current ? "text-foreground" : i < current ? "text-muted" : "text-foreground/80",
                )}
              >
                {s.text}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
