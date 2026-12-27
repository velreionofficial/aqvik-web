/**
 * A supply bill from the app, printed from the website (S42). The same
 * content as the app's PDF - business, customer, every line, the total and
 * the "Made with AQVIK" line - laid out for the browser's Print / Save as PDF.
 * Every value is escaped: bill text comes from the person's own records.
 */
import { inPdf, ownLines } from "./pdfText.ts";
import { formatRupees } from "./profiles.ts";

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const day = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}` : esc(iso));

export interface BillLine { date?: string; material?: string; quantity?: string; unit?: string; rate?: string; amount?: string; vehicle?: string; rst?: string; challan?: string; place?: string; gross?: string; tare?: string; extra?: Record<string, string> }
export interface Bill { number?: string; date?: string; customerName?: string; lines?: BillLine[]; notes?: string; status?: string }
export interface Business { legalName?: string; tradeName?: string; address?: string; gstin?: string; phone?: string }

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

export function billHtml(bill: Bill, business: Business): string {
  const name = business.tradeName || business.legalName || "";
  const lines = linesOf(bill);
  // S113: a column is printed only when some load has something in it; "no" written in one keeps it out.
  type Col = { head: string; n?: boolean; of: (l: BillLine) => string };
  const own = [...new Set(lines.flatMap((l) => ownLines(l.extra).map(([k]) => k)))];
  const maybe: Col[] = [{ head: "RST", of: (l) => inPdf(l.rst) }, { head: "Challan", of: (l) => inPdf(l.challan) }, { head: "Truck", of: (l) => inPdf(l.vehicle) }, { head: "Place", of: (l) => inPdf(l.place) }, { head: "Material", of: (l) => inPdf(l.material) },
    ...own.map((k): Col => ({ head: k, of: (l) => inPdf(l.extra?.[k]) })), { head: "Gross", n: true, of: (l) => inPdf(l.gross) }, { head: "Tare", n: true, of: (l) => inPdf(l.tare) },
    { head: "Qty", n: true, of: (l) => (inPdf(l.quantity) ? `${inPdf(l.quantity)} ${l.unit ?? ""}`.trim() : "") }, { head: "Rate", n: true, of: (l) => inPdf(l.rate) }];
  const cols = maybe.filter((c) => lines.some((l) => c.of(l) !== ""));
  const rows = lines.map((l, i) => `<tr><td>${i + 1}</td><td>${l.date ? day(l.date) : ""}</td>${cols.map((c) => `<td${c.n ? ' class="n"' : ""}>${esc(c.of(l))}</td>`).join("")}<td class="n">${formatRupees(linePaise(l))}</td></tr>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(bill.number)}</title><style>
body{font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#111;margin:18px 22px}
h1{font-size:20px;color:#0b2a5b;margin:0}table{width:100%;border-collapse:collapse;margin-top:10px}
th,td{border:1px solid #c9d1de;padding:4px 6px;text-align:left}th{background:#0b2a5b;color:#fff}.n{text-align:right}
.top{display:flex;justify-content:space-between;border-bottom:2px solid #0b2a5b;padding-bottom:8px}
.sum td{font-weight:bold;background:#e8edf6}.foot{margin-top:24px;color:#6b7280;font-size:9px;text-align:right}
@media print{button{display:none}}
</style></head><body>
<div class="top"><div><h1>${esc(name)}</h1><div>${esc(business.address)}</div><div>${business.gstin ? `GSTIN ${esc(business.gstin)}` : ""} ${business.phone ? `${business.gstin ? "· " : ""}${esc(business.phone)}` : ""}</div></div>
<div><b>Bill no:</b> ${esc(bill.number)}<br><b>Date:</b> ${bill.date ? day(bill.date) : ""}<br><b>Customer:</b> ${esc(bill.customerName)}</div></div>
<table><tr><th>#</th><th>Date</th>${cols.map((c) => `<th${c.n ? ' class="n"' : ""}>${esc(c.head)}</th>`).join("")}<th class="n">Amount</th></tr>${rows}
<tr class="sum"><td colspan="${cols.length + 2}">TOTAL</td><td class="n">${formatRupees(billTotalPaise(bill))}</td></tr></table>
${bill.notes ? `<p><b>Notes:</b> ${esc(bill.notes)}</p>` : ""}
<p style="margin-top:40px">For ${esc(name)}<br>Authorised signatory</p>
<div class="foot">Made with <b style="color:#0b2a5b;letter-spacing:2px">AQVIK</b> · free money &amp; business app · aqvik.com</div>
<button onclick="window.print()">Print / Save as PDF</button>
</body></html>`;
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
