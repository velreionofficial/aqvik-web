/**
 * Audio episodes of the books: the same narration as the YouTube episodes, with a transcript that
 * follows along. Add a case by dropping public/audio/<book>/<case>.mp3 and src/content/books/<book>/<case>/audio.json
 * (segments from the episode's timeline) and listing it here.
 */
import type { AudioSegment } from "@/lib/books/audio-sync";
import dtlCase1 from "./digital-thug-life/case-1/audio.json";
import dtlCase2 from "./digital-thug-life/case-2/audio.json";
import dtlCase3 from "./digital-thug-life/case-3/audio.json";

export type AudioEpisode = {
  book: string;
  caseSlug: string;
  src: string;
  voice: string;
  /** Empty until the episode is on YouTube; the page then hides the YouTube link. */
  youtubeId: string;
  durationSec: number;
  segments: AudioSegment[];
};

const ep = (book: string, caseSlug: string, data: { voice: string; youtubeId: string; durationSec: number; segments: AudioSegment[] }): AudioEpisode => ({
  book,
  caseSlug,
  src: `/audio/${book}/${caseSlug}.mp3`,
  ...data,
});

export const audioEpisodes: AudioEpisode[] = [
  ep("digital-thug-life", "case-1", dtlCase1),
  ep("digital-thug-life", "case-2", dtlCase2),
  ep("digital-thug-life", "case-3", dtlCase3),
];

export const findAudio = (book: string, caseSlug: string) => audioEpisodes.find((a) => a.book === book && a.caseSlug === caseSlug);
export const audioHref = (book: string, caseSlug: string) => `/books/${book}/${caseSlug}/audio`;
