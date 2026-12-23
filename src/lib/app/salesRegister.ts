/**
 * AQVIK on the web (S96): reads the app's SALES REGISTER. The phone keeps
 * every bill, GST invoice and credit or debit note in the month it is
 * dated: "sales-2026-12.json", and "sales-2026-12.2.json" and so on when a
 * month is large. An entry is written short (the server takes 900 KB a
 * file); this unpacks it into the bill the reports read, exactly as the
 * app's features/business/salesRegister.ts does. A cancelled or removed
 * bill stays in the file as "gone" and is left out. The website only
 * reads: bills are made in the app. Pure; tested in salesRegister.test.ts.
 */
export interface SaleLine { name: string; unit: string; qty: number; taxablePaise: number; hsn?: string; gstBp?: number; cgstPaise?: number; sgstPaise?: number; igstPaise?: number }
interface DocHead { number: string; date: string; party: string; buyerGstin: string; placeOfSupply: string; lines: SaleLine[]; taxablePaise: number; cgstPaise: number; sgstPaise: number; igstPaise: number; totalPaise: number; reverseCharge?: boolean }
export interface SaleDoc extends DocHead { kind: "gst-invoice" | "bill" }
export interface NoteDoc extends DocHead { kind: "credit-note" | "debit-note"; originals: string[] }

/** -1 for a credit note, +1 for a debit note: how it moves the month's sales and tax. */
export const noteSign = (n: Pick<NoteDoc, "kind">): 1 | -1 => (n.kind === "credit-note" ? -1 : 1);
const isNote = (doc: SaleDoc | NoteDoc): doc is NoteDoc => doc.kind === "credit-note" || doc.kind === "debit-note";

const FILE = /^sales-(\d{4}-(?:0[1-9]|1[0-2]))(?:\.([1-9]\d?))?\.json$/;
/** The month a register file holds, or null when the name is not one ("sales-index.json", "history.json"). */
export const registerMonth = (name: string): string | null => FILE.exec(name)?.[1] ?? null;
/** Which part of its month a file is: the first has no number in its name. */
const registerPart = (name: string): number => Number(FILE.exec(name)?.[2] ?? 1);

const KIND = { i: "gst-invoice", b: "bill", c: "credit-note", d: "debit-note" } as const;
const int = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

function unpack(e: Record<string, unknown>): SaleDoc | NoteDoc | null {
  const kind = KIND[str(e.k) as keyof typeof KIND];
  if (!kind || !Array.isArray(e.l) || !Array.isArray(e.t)) return null;
  const lines: SaleLine[] = [];
  for (const raw of e.l as unknown[]) {
    if (!Array.isArray(raw) || raw.length < 4) return null;
    const base = { name: str(raw[0]), unit: str(raw[1]), qty: int(raw[2]), taxablePaise: int(raw[3]) };
    lines.push(kind === "bill" ? base : { ...base, hsn: str(raw[4]), gstBp: int(raw[5]), cgstPaise: int(raw[6]), sgstPaise: int(raw[7]), igstPaise: int(raw[8]) });
  }
  const t = e.t as unknown[];
  const head: DocHead = {
    number: str(e.n), date: str(e.d), party: str(e.p), buyerGstin: str(e.g), placeOfSupply: str(e.s), lines,
    taxablePaise: int(t[0]), cgstPaise: int(t[1]), sgstPaise: int(t[2]), igstPaise: int(t[3]), totalPaise: int(t[4]), ...(e.r ? { reverseCharge: true } : {}),
  };
  if (kind === "credit-note" || kind === "debit-note") return { kind, ...head, originals: (Array.isArray(e.o) ? e.o : []).map(str).filter((n) => n !== "") };
  return { kind, ...head };
}

export interface RegisterDocs { sales: SaleDoc[]; notes: NoteDoc[] }

/** Every bill and note of `month` from the profile's files; a bill is counted once however many parts name it, and never when any part marks it gone. */
export function registerDocs(files: ReadonlyArray<{ name: string; body: unknown }>, month: string): RegisterDocs {
  const live = new Map<string, SaleDoc | NoteDoc>();
  const gone = new Set<string>();
  for (const file of [...files].filter((f) => registerMonth(f.name) === month).sort((a, b) => registerPart(a.name) - registerPart(b.name))) {
    const list = (file.body as { docs?: unknown } | null)?.docs;
    for (const item of (Array.isArray(list) ? list : []) as Array<Record<string, unknown> | null>) {
      if (!item || typeof item.id !== "string" || !item.id) continue;
      if (item.gone) { gone.add(item.id); continue; }
      if (live.has(item.id)) continue;
      const doc = unpack(item);
      if (doc) live.set(item.id, doc);
    }
  }
  const sales: SaleDoc[] = [];
  const notes: NoteDoc[] = [];
  for (const [id, doc] of live) {
    if (gone.has(id)) continue;
    if (isNote(doc)) notes.push(doc); else sales.push(doc);
  }
  return { sales, notes };
}

/**
 * The month up to which bills may be missing, from the app's "sales-index.json"
 * ({ starts: [{ id, at, shortUpTo }] }); "" when none are. A phone whose list of
 * papers was already full when it began the register had dropped older bills by
 * then, and names the month of its oldest paper. The EARLIEST start is the truth,
 * as in the app: a second phone starts later and knows less.
 */
export function shortUpTo(indexRaw: unknown): string {
  const list = (indexRaw as { starts?: unknown } | null)?.starts;
  const starts: Array<{ id: string; at: string; shortUpTo: string }> = [];
  for (const item of (Array.isArray(list) ? list : []) as Array<Record<string, unknown> | null>) {
    if (!item || typeof item.id !== "string" || !item.id || typeof item.at !== "string" || starts.some((s) => s.id === item.id)) continue;
    starts.push({ id: item.id, at: item.at, shortUpTo: typeof item.shortUpTo === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(item.shortUpTo) ? item.shortUpTo : "" });
  }
  return [...starts].sort((a, b) => a.at.localeCompare(b.at))[0]?.shortUpTo ?? "";
}

/** The register files of one month among a profile's files, first part first. */
export function monthFiles<T extends { name: string }>(files: readonly T[], month: string): T[] {
  return files.filter((f) => registerMonth(f.name) === month).sort((a, b) => registerPart(a.name) - registerPart(b.name));
}

/** Whether the profile has a register at all: without one the phone has not been updated (or opened) yet, and the web has no bills to read. */
export const hasRegister = (files: ReadonlyArray<{ name: string }>): boolean => files.some((f) => registerMonth(f.name) !== null);
