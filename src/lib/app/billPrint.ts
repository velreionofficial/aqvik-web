/**
 * A supply bill from the app, printed from the website (S42). The same
 * content as the app's PDF - business, customer, every line, the total and
 * the "Made with AQVIK" line - laid out for the browser's Print / Save as PDF.
 * Every value is escaped: bill text comes from the person's own records.
 */
import { ACCOUNT_WORDS } from "./core/accountWords.ts";
import { accountHtml, type Account, type AccountPaper, type Load } from "./core/account.ts";
import { inPdf, ownLines } from "./pdfText.ts";
import { formatRupees } from "./profiles.ts";

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const day = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}` : esc(iso));

export interface BillLine { date?: string; material?: string; quantity?: string; unit?: string; rate?: string; amount?: string; vehicle?: string; rst?: string; challan?: string; place?: string; gross?: string; tare?: string; extra?: Record<string, string> }
export interface Bill { number?: string; date?: string; customerName?: string; lines?: BillLine[]; notes?: string; status?: string }
export interface Business { legalName?: string; tradeName?: string; address?: string; gstin?: string; phone?: string; bankName?: string; accountNumber?: string; ifsc?: string; upiId?: string }

/** A line's amount in paise: its own amount, else quantity x rate. */
export function linePaise(l: BillLine): number {
  if (!l || typeof l !== "object") return 0;   // S97: a line that is not a record counts for nothing, it does not break the page
  const amount = typeof l.amount === "string" || typeof l.amount === "number" ? Number(l.amount) : NaN;
  if (l.amount && Number.isFinite(amount)) return Math.round(amount * 100);
  const q = Number(l.quantity);
  const r = Number(l.rate);
  return Number.isFinite(q) && Number.isFinite(r) ? Math.round(q * r * 100) : 0;
}

const linesOf = (b: Bill): BillLine[] => (Array.isArray(b?.lines) ? b.lines.filter((l) => Boolean(l) && typeof l === "object") : []);
export const billTotalPaise = (b: Bill) => linesOf(b).reduce((s, l) => s + linePaise(l), 0);

/** S115: the bill with the customer's whole account under it. `account` null (a cancelled bill, or one not in the khata): the bill by itself. */
export function billHtml(bill: Bill, business: Business, account: Account | null = null, o: { phone?: string; vehicle?: (id: string) => string } = {}): string {
  const loads = linesOf(bill).map((l) => ({ ref: "", load: loadOf(l, bill.date) })).sort((x, y) => x.load.date.localeCompare(y.load.date)); const sum = billTotalPaise(bill);
  const alone: Account = { from: bill.date ?? "", to: bill.date ?? "", openingPaise: 0, supply: loads, supplyPaise: sum, other: [], otherPaise: 0, payments: [], receivedPaise: 0, cash: [], cashPaise: 0, totalPaise: sum, closingPaise: sum };
  return accountHtml(account ? { ...account, from: bill.date || account.from } : alone, paperOf("en", business, { kind: "bill", withAccount: account !== null, customer: { name: bill.customerName ?? "", phone: o.phone }, billNumber: bill.status === "cancelled" ? `${bill.number ?? ""} (CANCELLED)` : bill.number, notes: bill.notes, vehicleName: o.vehicle }));
}
export const loadOf = (l: BillLine, date = ""): Load => ({ date: l.date || date, vehicle: l.vehicle ?? "", rst: l.rst ?? "", challan: l.challan ?? "", place: l.place ?? "", material: l.material ?? "", quantity: l.quantity ?? "", unit: l.unit ?? "", rate: l.rate ?? "", gross: l.gross ?? "", tare: l.tare ?? "", extra: l.extra ?? {}, amountPaise: linePaise(l) });
/** What every hisaab paper carries: the owner's own details at the top, AQVIK's one line at the foot. */
export function paperOf(lang: "en" | "hn" | "hi", b: Business, o: { kind: "bill" | "statement"; withAccount: boolean; customer: { name: string; phone?: string }; billNumber?: string; notes?: string; vehicleName?: (id: string) => string }): AccountPaper {
  return { kind: o.kind, words: ACCOUNT_WORDS[lang], withAccount: o.withAccount, customer: o.customer, billNumber: o.billNumber, notes: o.notes, button: true,
    business: { name: b.tradeName || b.legalName || "", address: b.address ?? "", phone: b.phone ?? "", gstin: b.gstin ?? "", bankName: b.bankName, accountNumber: b.accountNumber, ifsc: b.ifsc, upiId: b.upiId },
    monthName: (m) => new Date(`${m}-15T12:00:00`).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { month: "short", year: "numeric" }), vehicleName: o.vehicleName ?? ((id) => id),
    footer: '<div class="foot">Made with <b style="color:#0b2a5b;letter-spacing:2px">AQVIK</b> · free money &amp; business app · aqvik.com</div>' };
}

export interface TripPaper { number: string; date: string; customer: string; from: string; to: string; vehicle: string; driver: string; material: string; quantity: string; unit: string; rate: string; rst: string; challan: string; freightPaise: number; extra?: unknown }
/** S113: one trip on a page, to give or send. What it cost and earned is the owner's and is never on it. */
export function tripHtml(t: TripPaper, business: Business): string {
  const rows: Array<[string, string]> = ([["From", t.from], ["To", t.to], ["Vehicle", t.vehicle], ["Driver", t.driver], ["Material", t.material], ["Quantity", inPdf(t.quantity) ? `${inPdf(t.quantity)} ${t.unit}` : ""], ["Rate", inPdf(t.rate) ? `₹${inPdf(t.rate)}${t.unit ? ` / ${t.unit}` : ""}` : ""], ["RST no.", t.rst], ["Challan no.", t.challan], ...ownLines(t.extra)] as Array<[string, string]>).filter(([, v]) => inPdf(v) !== "");
  const name = business.tradeName || business.legalName || "";
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(t.number)}</title><style>
body{font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#111;margin:18px 22px}h1{font-size:20px;color:#0b2a5b;margin:0}table{width:100%;border-collapse:collapse;margin-top:12px}
td{border:1px solid #c9d1de;padding:6px 8px}td:first-child{width:32%;color:#4b5563}.top{display:flex;justify-content:space-between;gap:12px;border-bottom:2px solid #0b2a5b;padding-bottom:8px}
.sum td{font-weight:bold;background:#e8edf6;color:#111}.foot{margin-top:24px;color:#6b7280;font-size:9px;text-align:right}@media print{button{display:none}}
</style></head><body>
<div class="top"><div><h1>${esc(name)}</h1><div>${esc(business.address)}</div><div>${business.gstin ? `GSTIN ${esc(business.gstin)}` : ""} ${business.phone ? `${business.gstin ? "· " : ""}${esc(business.phone)}` : ""}</div></div>
<div><b>Trip:</b> ${esc(t.number)}<br><b>Date:</b> ${day(t.date)}${inPdf(t.customer) ? `<br><b>Customer:</b> ${esc(t.customer)}` : ""}</div></div>
<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}${t.freightPaise > 0 ? `<tr class="sum"><td>Freight</td><td>${formatRupees(t.freightPaise)}</td></tr>` : ""}</table>
<p style="margin-top:40px">For ${esc(name)}<br>Authorised signatory</p>
<div class="foot">Made with <b style="color:#0b2a5b;letter-spacing:2px">AQVIK</b> · free money &amp; business app · aqvik.com</div>
<button onclick="window.print()">Print / Save as PDF</button>
</body></html>`;
}
