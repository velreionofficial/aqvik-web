/**
 * AQVIK on the web (S97): reading a file's records without trusting them.
 *
 * Most pages read their file through a careful reader (pattis.ts, crops.ts...).
 * A few lists - trips, vehicles, staff, supply bills - were shown straight from
 * the file. One entry that was not a record (a `null` left by an interrupted
 * save, a number where a name belongs) then threw while the page was being
 * drawn, and with no safety net the WHOLE dashboard became a blank "Application
 * error" page: the owner could not reach any tab, on any device, until the file
 * changed. Found by opening every tab of every kind of business in a real
 * browser with such files.
 *
 * Everything here turns "whatever the file holds" into something a page can
 * always draw. Pure; tested in safe.test.ts.
 */
import type { Bill, BillLine, Business } from "./billPrint.ts";

/** Text a page can show: a string as it is, a number as digits, anything else as nothing. */
export const text = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : "");

const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);

/** Only the entries of a list that are records. Not a list: nothing. */
export function records(v: unknown): Array<Record<string, unknown>> {
  return Array.isArray(v) ? v.filter(isRecord) : [];
}

/** A list read as records with exactly these fields, each one text. Entries without an id are left out, and an id is kept once. */
export function rows<K extends string>(v: unknown, keys: readonly K[]): Array<Record<K | "id", string>> {
  const seen = new Set<string>();
  const out: Array<Record<K | "id", string>> = [];
  for (const r of records(v)) {
    const id = text(r.id);
    if (id === "" || seen.has(id)) continue;
    seen.add(id);
    const row = { id } as Record<K | "id", string>;
    for (const k of keys) row[k] = text(r[k]) as Record<K | "id", string>[K];
    out.push(row);
  }
  return out;
}

/** A map of text to text (which account or customer belongs to which profile). Anything else: empty. */
export function textMap(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isRecord(v)) return out;
  for (const [k, value] of Object.entries(v)) if (typeof value === "string" && value !== "") out[k] = value;
  return out;
}

/** The photo files kept for each entry: entry id -> [{ file }]. */
export function photoIndexOf(v: unknown): Record<string, Array<{ file: string }>> {
  const out: Record<string, Array<{ file: string }>> = {};
  if (!isRecord(v)) return out;
  for (const [id, list] of Object.entries(v)) {
    const files = records(list).map((p) => (typeof p.file === "string" ? p.file : "")).filter((f) => f !== "");
    if (files.length > 0) out[id] = files.map((file) => ({ file }));
  }
  return out;
}

/**
 * The business details. The five fields a page shows are made text; every other
 * field (counters, settings the app keeps here) is passed through untouched,
 * because this same object is what the details form saves back.
 */
export function businessOf(v: unknown): Business {
  if (!isRecord(v)) return {};
  const out: Record<string, unknown> = { ...v };
  for (const k of ["legalName", "tradeName", "address", "gstin", "phone"] as const) {
    if (k in out && typeof out[k] !== "string") out[k] = text(out[k]);
  }
  return out as Business;
}

const LINE_KEYS = ["date", "material", "quantity", "unit", "rate", "amount", "vehicle", "rst", "challan", "place", "tripId", "gross", "tare"] as const;
export type SafeBill = Bill & { id: string; customerId?: string; lines: Array<BillLine & { tripId?: string }> };

/** The supply bills of a file, each with text fields and lines that are records. */
export function billsOf(v: unknown): SafeBill[] {
  const seen = new Set<string>();
  const out: SafeBill[] = [];
  for (const b of records(v)) {
    const id = text(b.id);
    if (id === "" || seen.has(id)) continue;
    seen.add(id);
    const lines = records(b.lines).map((l) => {
      const line: Record<string, string> = {};
      for (const k of LINE_KEYS) { const value = text(l[k]); if (value !== "") line[k] = value; }
      return { ...line, ...(isRecord(l.extra) ? { extra: textMap(l.extra) } : {}) } as BillLine & { tripId?: string };
    });
    out.push({ id, number: text(b.number), date: text(b.date), ...(text(b.customerId) ? { customerId: text(b.customerId) } : {}), customerName: text(b.customerName), notes: text(b.notes), status: text(b.status), lines });
  }
  return out;
}
