/**
 * Audio episodes: the narration of a case with its transcript, one segment per paragraph.
 * A segment starts at `t` seconds and lasts until the next one starts. Import-free so tests run under node --test.
 */
export type AudioSegment = { t: number; text: string };

/** Index of the segment playing at `time`, or -1 before the first one starts. Binary search; segments sorted by t. */
export function segmentAt(segments: readonly AudioSegment[], time: number): number {
  let lo = 0;
  let hi = segments.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((segments[mid]?.t ?? Infinity) <= time) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

/** "m:ss" for a time in seconds; negative and NaN read as 0. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
