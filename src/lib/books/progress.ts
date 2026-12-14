/**
 * "Continue where you left off" for a book: the last part read or audio episode opened, kept in this
 * browser only (localStorage). Nothing leaves the device. Reads and writes never throw: storage can
 * be missing, full or blocked, and the page must work the same without it.
 */
export type BookProgress = { caseN: number; caseSlug: string; kind: "read" | "audio"; href: string; label: string; at: number };

const key = (book: string) => `aqvik:book:${book}:last`;

export function parseProgress(raw: string | null): BookProgress | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<BookProgress>;
    if (typeof v.caseN !== "number" || typeof v.caseSlug !== "string" || typeof v.href !== "string" || !v.href.startsWith("/books/")) return null;
    if (v.kind !== "read" && v.kind !== "audio") return null;
    return { caseN: v.caseN, caseSlug: v.caseSlug, kind: v.kind, href: v.href, label: typeof v.label === "string" ? v.label : "", at: typeof v.at === "number" ? v.at : 0 };
  } catch {
    return null;
  }
}

export function loadProgress(book: string): BookProgress | null {
  try {
    return parseProgress(window.localStorage.getItem(key(book)));
  } catch {
    return null;
  }
}

export function saveProgress(book: string, p: Omit<BookProgress, "at">) {
  try {
    window.localStorage.setItem(key(book), JSON.stringify({ ...p, at: Date.now() }));
  } catch {
    // storage unavailable: nothing to remember
  }
}

/** Language the reader last picked on the series page. */
export const LANG_KEY = "aqvik:book:lang";
