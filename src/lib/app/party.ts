/**
 * AQVIK on the web (S110): one person's page - every entry with them in the
 * open profile and what was due after each, their trips, their supply bills
 * and a hisaab to print. The page holds only the newest entries, so whatever
 * the server's balance has beyond them is shown as the older balance: the
 * last line always equals the person's own due. Pure; tested in party.test.ts.
 */
import type { OEntry } from "./overview.ts";
import { formatRupees } from "./profiles.ts";

const tagList = (tags: OEntry["tags"]): string[] => (Array.isArray(tags) ? tags.map(String) : typeof tags === "string" ? tags.split(",").map((t) => t.trim()) : []);
/** What an entry does to a person's due, by the server's own rule. A cash sale or an expense changes nothing. */
export function dueChange(type: string, amount: number): number {
  const p = Math.round(Number(amount) || 0);
  if (type === "lend" || type === "borrow_repayment") return p;
  return type === "lend_repayment" || type === "borrow" || type === "udhaar_adjustment" || type === "udhaar_external_borrow" ? -p : 0;
}
export interface HistoryRow { entry: OEntry; change: number; after: number }
export interface History { rows: HistoryRow[]; olderPaise: number; gavePaise: number; gotPaise: number; cashPaise: number }

/** Newest first. `netPaise` is the person's due in this profile, as the server has it. */
export function partyHistory(id: string, entries: readonly OEntry[], netPaise: number): History {
  const mine = entries.filter((e) => e.borrowLendId === id || (!e.borrowLendId && tagList(e.tags).includes(`cust:${id}`)))
    .slice().sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.id.localeCompare(b.id));
  const out: History = { rows: [], olderPaise: netPaise - mine.reduce((s, e) => s + dueChange(e.type, e.amount), 0), gavePaise: 0, gotPaise: 0, cashPaise: 0 };
  let after = out.olderPaise;
  for (const entry of mine) {
    const change = dueChange(entry.type, entry.amount);
    after += change;
    if (change > 0) out.gavePaise += change; else if (change < 0) out.gotPaise -= change; else if (entry.type === "income") out.cashPaise += Math.round(Number(entry.amount) || 0);
    out.rows.unshift({ entry, change, after });
  }
  return out;
}

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const signed = (p: number) => `${p < 0 ? "-" : ""}${formatRupees(Math.abs(p))}`;
export interface HisaabWords { title: string; date: string; detail: string; gave: string; got: string; due: string; older: string; print: string }
/** The person's hisaab as a page to print or save as PDF. Every value is escaped. */
export function hisaabHtml(o: { person: string; phone?: string; business: string; address?: string; netPaise: number; words: HisaabWords; older: number; rows: Array<{ day: string; detail: string; change: number; after: number }> }): string {
  const w = o.words;
  const lines = o.rows.map((r) => `<tr><td>${esc(r.day)}</td><td>${esc(r.detail)}</td><td class="n">${r.change > 0 ? formatRupees(r.change) : ""}</td><td class="n">${r.change < 0 ? formatRupees(-r.change) : ""}</td><td class="n">${signed(r.after)}</td></tr>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(o.person)}</title><style>
body{font-family:Helvetica,Arial,"Noto Sans Devanagari",sans-serif;font-size:12px;color:#111;margin:20px 24px}h1{font-size:20px;color:#0b2a5b;margin:0}
table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #c9d1de;padding:5px 7px;text-align:left}th{background:#0b2a5b;color:#fff}.n{text-align:right;white-space:nowrap}
.top{display:flex;justify-content:space-between;gap:16px;border-bottom:2px solid #0b2a5b;padding-bottom:8px}.sum td{font-weight:bold;background:#e8edf6}.foot{margin-top:24px;color:#6b7280;font-size:10px;text-align:right}
@media print{button{display:none}}</style></head><body>
<div class="top"><div><h1>${esc(o.business)}</h1><div>${esc(o.address)}</div></div><div><b>${esc(w.title)}</b><br>${esc(o.person)}<br>${esc(o.phone)}</div></div>
<table><tr><th>${esc(w.date)}</th><th>${esc(w.detail)}</th><th class="n">${esc(w.gave)}</th><th class="n">${esc(w.got)}</th><th class="n">${esc(w.due)}</th></tr>
${o.older !== 0 ? `<tr><td></td><td>${esc(w.older)}</td><td></td><td></td><td class="n">${signed(o.older)}</td></tr>` : ""}${lines}
<tr class="sum"><td colspan="4">${esc(w.due)}</td><td class="n">${signed(o.netPaise)}</td></tr></table>
<div class="foot">Made with <b style="color:#0b2a5b;letter-spacing:2px">AQVIK</b> · aqvik.com</div><p><button onclick="window.print()">${esc(w.print)}</button></p></body></html>`;
}
