/**
 * AQVIK on the web (S113): a line the owner does not want on a printed paper.
 * Left empty, or answered "no" in any of the ways people write it, it is not
 * printed; the record keeps what was typed. The app has the same rule
 * (features/supply/slip.ts, inPdf). Pure.
 */
const NO = /^(no|na|n\/a|n\.a\.?|nil|none|nahi|nahin|नहीं|नही|-+)$/i;
export const inPdf = (v: unknown): string => { const t = typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : ""; return NO.test(t) ? "" : t; };
/** The person's own lines that have both a name and something to say. */
export const ownLines = (extra: unknown): Array<[string, string]> => Object.entries(extra && typeof extra === "object" && !Array.isArray(extra) ? (extra as Record<string, unknown>) : {}).map(([k, v]) => [k.trim(), inPdf(v)] as [string, string]).filter(([k, v]) => k !== "" && v !== "" && k !== "LR no");
