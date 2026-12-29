/**
 * AQVIK on the web (S110): the account books made from the entries - profit
 * and loss, day book, an account's own book with a running balance, and the
 * money of one vehicle, trip, crop, booking, site or job. The cash rule is
 * the app's (features/vehicles/vehicle.ts): an entry with no account moved
 * no money, so work done on udhaar is counted apart until it is paid.
 * Pure; tested in books.test.ts.
 */
import { hireState, type Hire } from "./core/supplyHelp.ts";
import { categoryName } from "./categories.ts";
import type { OEntry } from "./overview.ts";
import { dayOf } from "./report.ts";

export type BookEntry = OEntry & { counterAccountId?: string | null };
export const tagsOf = (tags: OEntry["tags"]): string[] => (Array.isArray(tags) ? tags.map(String) : typeof tags === "string" ? tags.split(",").map((t) => t.trim()).filter(Boolean) : []);
/** The id after a prefix: tagValue(tags, "veh:"). */
export const tagValue = (tags: OEntry["tags"], prefix: string): string | null => tagsOf(tags).find((t) => t.startsWith(prefix))?.slice(prefix.length) ?? null;
const paise = (e: OEntry) => Math.max(0, Math.round(Number(e.amount) || 0));

/** S119: what someone already owed, or was owed, when the books were started here. It is in the khata, and in no sale or purchase. */
export const OLD_DUE = "old:due";
export const isOldDue = (e: Pick<OEntry, "tags">): boolean => tagsOf(e.tags).includes(OLD_DUE);

const INFLOW = new Set(["income", "borrow", "lend_repayment"]);
const OUTFLOW = new Set(["expense", "lend", "borrow_repayment", "investment"]);
const CREDIT = new Set(["lend", "borrow", "lend_repayment", "borrow_repayment"]);
/** S112: a vehicle's money by the app's rule. Work on udhaar is earned the day it is done, so the party's payment later is not earned again. */
export function vehicleMoney(entries: readonly BookEntry[], id: string): LabelMoney & { earnedPaise: number; profitPaise: number } {
  const m = labelMoney(entries.filter((e) => e.type !== "lend_repayment" || tagsOf(e.tags).some((t) => t.startsWith("staff:"))), `veh:${id}`);
  const all = labelMoney(entries, `veh:${id}`);
  return { ...m, rows: all.rows, earnedPaise: m.inPaise + m.creditPaise, profitPaise: m.inPaise + m.creditPaise - m.outPaise };
}

export interface LabelMoney { inPaise: number; creditPaise: number; outPaise: number; rows: BookEntry[] }
/** Everything written on one label, newest first as the entries are. */
export function labelMoney(entries: readonly BookEntry[], tag: string): LabelMoney {
  const out: LabelMoney = { inPaise: 0, creditPaise: 0, outPaise: 0, rows: [] };
  for (const e of entries) {
    if (!tagsOf(e.tags).includes(tag)) continue;
    out.rows.push(e);
    if (CREDIT.has(e.type) && !e.accountId) { if (e.type === "lend") out.creditPaise += paise(e); /* S143: taken for a truck on udhaar (diesel, a tyre) is its cost that day; paying for it later names no truck. */ else if (e.type === "borrow" && tagsOf(e.tags).some((t) => t.startsWith("veh:"))) out.outPaise += paise(e); } else if (INFLOW.has(e.type)) out.inPaise += paise(e); else if (OUTFLOW.has(e.type)) out.outPaise += paise(e);
  }
  return out;
}

/** A hired truck's hire not yet paid is still the trip's cost. */
export function hireDue(trip: unknown): number {
  return hireState((trip as { hire?: Hire } | null)?.hire).leftPaise;
}

export type Period = "month" | "last" | "year";
/** First and last day. The year is the accounts' year, from 1 April. */
export function periodDays(p: Period, today: string): { from: string; to: string } {
  const y = Number(today.slice(0, 4)); const m = Number(today.slice(5, 7));
  const two = (n: number) => String(n).padStart(2, "0");
  if (p === "month") return { from: `${today.slice(0, 7)}-01`, to: today };
  if (p === "year") return { from: `${m >= 4 ? y : y - 1}-04-01`, to: today };
  const [ly, lm] = m === 1 ? [y - 1, 12] : [y, m - 1];
  return { from: `${ly}-${two(lm)}-01`, to: `${ly}-${two(lm)}-${two(new Date(Date.UTC(ly, lm, 0)).getUTCDate())}` };
}
export const within = <T extends OEntry>(entries: readonly T[], from: string, to: string): T[] => entries.filter((e) => { const d = dayOf(e.occurredAt); return d !== "" && d >= from && d <= to; });

export interface Line { name: string | null; paise: number }
export interface ProfitLoss { income: Line[]; expense: Line[]; incomePaise: number; expensePaise: number; profitPaise: number; soldOnCreditPaise: number; boughtOnCreditPaise: number }
/** Money earned less money spent, by what each was for. Udhaar sold and bought in the period is shown beside it, never mixed in. */
export function profitLoss(entries: readonly OEntry[]): ProfitLoss {
  const inn = new Map<string | null, number>(); const out = new Map<string | null, number>();
  let sold = 0; let bought = 0;
  for (const e of entries) {
    if (e.type === "income" || e.type === "expense") { const map = e.type === "income" ? inn : out; const n = categoryName(e.categoryId); map.set(n, (map.get(n) ?? 0) + paise(e)); }
    else if (isOldDue(e)) continue;
    else if (!e.accountId && e.type === "lend") sold += paise(e); else if (!e.accountId && e.type === "borrow") bought += paise(e);
  }
  const lines = (m: Map<string | null, number>): Line[] => [...m].map(([name, p]) => ({ name, paise: p })).sort((a, b) => Number(a.name === null) - Number(b.name === null) || b.paise - a.paise);
  const sum = (m: Map<string | null, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  const incomePaise = sum(inn); const expensePaise = sum(out);
  return { income: lines(inn), expense: lines(out), incomePaise, expensePaise, profitPaise: incomePaise - expensePaise, soldOnCreditPaise: sold, boughtOnCreditPaise: bought };
}

export interface BookRow { entry: BookEntry; change: number; after: number }
/**
 * An account's book, newest first, ending at the balance it has now. What is
 * older than the entries on the page is the opening balance, so the book
 * always agrees with the account.
 */
export function accountBook(id: string, entries: readonly BookEntry[], balancePaise: number): { rows: BookRow[]; openingPaise: number } {
  const change = (e: BookEntry): number => {
    if (e.type === "transfer") return (e.counterAccountId === id ? paise(e) : 0) - (e.accountId === id ? paise(e) : 0);
    return e.accountId !== id ? 0 : INFLOW.has(e.type) ? paise(e) : OUTFLOW.has(e.type) || e.type === "bill_payment" ? -paise(e) : 0;
  };
  const mine = entries.filter((e) => e.accountId === id || e.counterAccountId === id).slice().sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.id.localeCompare(b.id));
  const openingPaise = balancePaise - mine.reduce((s, e) => s + change(e), 0);
  const rows: BookRow[] = [];
  let after = openingPaise;
  for (const entry of mine) { const c = change(entry); after += c; rows.unshift({ entry, change: c, after }); }
  return { rows, openingPaise };
}

/** Records other pages keep in step with their entry: such an entry is changed where the record is. */
const OWNED = ["sbill:", "trip:", "job:", "bkg:", "pur:", "patti:", "work:", "crop:", "site:", "inv:", "staff:", "dairy:", "fee:", "girvi:"];
export const canDelete = (e: OEntry): boolean => ["income", "expense", "lend", "lend_repayment"].includes(e.type) && tagsOf(e.tags).every((t) => t === "book:shop" || /^(prof|cust|veh):/.test(t)) && !OWNED.some((p) => tagValue(e.tags, p) !== null);

/** A sheet for Excel. Text that would start a formula there is kept as text. */
export function csv(rows: ReadonlyArray<ReadonlyArray<string | number>>): string {
  const cell = (v: string | number) => { if (typeof v === "number") return String(v); const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  return `\uFEFF${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
/** Any of the books as a page to print or save as PDF. `right` are the columns of figures; a row marked bold is a total. */
export function bookHtml(o: { title: string; business: string; address?: string; period: string; head: string[]; right: number[]; rows: Array<{ cells: string[]; bold?: boolean }>; print: string }): string {
  const cls = (i: number) => (o.right.includes(i) ? ' class="n"' : "");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(o.title)}</title><style>
body{font-family:Helvetica,Arial,"Noto Sans Devanagari",sans-serif;font-size:12px;color:#111;margin:20px 24px}h1{font-size:20px;color:#0b2a5b;margin:0}
table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #c9d1de;padding:5px 7px;text-align:left}th{background:#0b2a5b;color:#fff}.n{text-align:right;white-space:nowrap}
.top{display:flex;justify-content:space-between;gap:16px;border-bottom:2px solid #0b2a5b;padding-bottom:8px}.b td{font-weight:bold;background:#e8edf6}.foot{margin-top:24px;color:#6b7280;font-size:10px;text-align:right}@media print{button{display:none}}</style></head><body>
<div class="top"><div><h1>${esc(o.business)}</h1><div>${esc(o.address)}</div></div><div><b>${esc(o.title)}</b><br>${esc(o.period)}</div></div>
<table><tr>${o.head.map((h, i) => `<th${cls(i)}>${esc(h)}</th>`).join("")}</tr>${o.rows.map((r) => `<tr${r.bold ? ' class="b"' : ""}>${r.cells.map((c, i) => `<td${cls(i)}>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>
<div class="foot">Made with <b style="color:#0b2a5b;letter-spacing:2px">AQVIK</b> · aqvik.com</div><p><button onclick="window.print()">${esc(o.print)}</button></p></body></html>`;
}
