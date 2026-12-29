/**
 * S122: a trip's whole account - what it earned, what it cost, what is still
 * to come from the customer, how many days it took and what each day made -
 * and that account on paper, for one trip or for many. The app and the
 * website use this same file (features/trips/tripBook.ts and
 * lib/app/core/tripBook.ts); change both together. Pure.
 */
export interface TripEntry {
  id: string; type: string; paise: number;
  /** Cash or bank moved. Work on udhaar moves none. */
  moved: boolean;
  /** The person whose khata it is in, or "". */
  party: string;
  tags: readonly string[]; note: string;
  /** Full time, for the order; and the day in India's calendar. */
  at: string; day: string;
  /** What it was for, and the account it moved, in words ready to print. */
  what: string; account: string;
}
export interface TripFacts {
  id: string; number: string; date: string; endDate: string; open: boolean;
  vehicle: string; customerId: string; customer: string; driver: string; khalasi: string;
  from: string; to: string; material: string; quantity: string; unit: string; rate: string; rst: string; challan: string;
  freightPaise: number; hireDuePaise: number;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
/** The days a trip took, the first and the last both counted. A running trip is counted up to today. */
export function tripDays(start: string, end: string, open: boolean, today: string): number {
  const last = ISO.test(end) ? end : open ? today : "";
  if (!ISO.test(start) || !last) { return 0; }
  const at = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
  return Math.max(1, Math.round((at(last) - at(start)) / 86400000) + 1);
}

const valueOf = (tags: readonly string[], prefix: string) => tags.find((t) => t.startsWith(prefix))?.slice(prefix.length) ?? "";
/** Which part of which payment paid which trip. */
export interface Paid { paymentId: string; tripId: string; paise: number }

/**
 * A customer pays; the khata comes down; and the trip has to know it. A
 * payment written on a trip pays that trip. One written on the customer pays
 * the oldest that is still due, as everybody counts it. `numbers` gives a
 * trip's id by its number, for payments that only name it in the note.
 */
export function paidTrips(entries: readonly TripEntry[], numbers: Readonly<Record<string, string>> = {}): Paid[] { return settleDues(entries, numbers).paid; }

/** One thing given on udhaar, and how much of it is still to come. `moved`: money lent from cash or bank, not work done. */
export interface DueLeft { id: string; day: string; tags: readonly string[]; moved: boolean; paise: number; leftPaise: number }
/** What a payment can be written against, besides a trip. */
const LINKS = ["sbill:", "mon:", "bkg:", "site:", "job:", "crop:", "con:"] as const;
/** S124: every due with what is left of it after all payments, so a trip, a vehicle and a customer never tell different stories. */
export function settleDues(entries: readonly TripEntry[], numbers: Readonly<Record<string, string>> = {}): { paid: Paid[]; dues: DueLeft[] } {
  const paid: Paid[] = []; const all: DueLeft[] = [];
  const byParty = new Map<string, TripEntry[]>();
  for (const e of entries) { if (e.party && (e.type === "lend" || e.type === "lend_repayment")) { const l = byParty.get(e.party); if (l) { l.push(e); } else { byParty.set(e.party, [e]); } } }
  for (const list of byParty.values()) {
    const sorted = [...list].sort((a, b) => a.at.localeCompare(b.at));
    const dues = sorted.filter((e) => e.type === "lend").map((e): DueLeft => ({ id: e.id, day: e.day, tags: e.tags, moved: e.moved, paise: e.paise, leftPaise: e.paise }));
    const pays = sorted.filter((e) => e.type === "lend_repayment").map((e) => ({
      id: e.id, left: e.paise, tags: e.tags,
      trip: valueOf(e.tags, "with:") || valueOf(e.tags, "trip:") || numbers[/^Payment for (T-\d+)/.exec(e.note)?.[1] ?? ""] || "",
    }));
    const settle = (p: (typeof pays)[number], d: DueLeft) => {
      const x = Math.min(p.left, d.leftPaise);
      if (x <= 0) { return; }
      p.left -= x; d.leftPaise -= x;
      const trip = valueOf(d.tags, "trip:");
      if (trip) { paid.push({ paymentId: p.id, tripId: trip, paise: x }); }
    };
    const linked = (p: (typeof pays)[number], d: DueLeft) => (p.trip !== "" && p.trip === valueOf(d.tags, "trip:")) || LINKS.some((k) => { const v = valueOf(p.tags, k); return v !== "" && v === valueOf(d.tags, k); });
    for (const p of pays) { for (const d of dues) { if (linked(p, d)) { settle(p, d); } } }
    for (const p of pays) { for (const d of dues) { settle(p, d); } }
    all.push(...dues);
  }
  return { paid, dues: all };
}
/** Still to come for the work written on one label ("veh:BR26...") between two days. */
export const stillDue = (dues: readonly DueLeft[], tag: string, from = "0000", to = "9999"): number => dues.reduce((s, d) => s + (!d.moved && d.day >= from && d.day <= to && d.tags.includes(tag) ? d.leftPaise : 0), 0);

export interface TripLine { id: string; day: string; what: string; note: string; account: string; paise: number }
export interface TripSheet {
  trip: TripFacts;
  income: TripLine[]; expense: TripLine[];
  earnedPaise: number; spentPaise: number; profitPaise: number;
  /** Of what was earned: written on udhaar, paid since, and still to come. */
  creditPaise: number; paidPaise: number; duePaise: number;
  /** Freight agreed that no entry shows yet. */
  unwrittenPaise: number;
  days: number; perDayPaise: number;
}

const IN = new Set(["income", "lend_repayment", "borrow"]);
const OUT = new Set(["expense", "lend", "borrow_repayment", "investment"]);
/** Every trip's account in one pass over the entries. */
export function tripSheets(trips: readonly TripFacts[], entries: readonly TripEntry[], today: string): TripSheet[] {
  const mine = new Map<string, TripEntry[]>();
  for (const e of entries) { const id = valueOf(e.tags, "trip:"); if (id) { const l = mine.get(id); if (l) { l.push(e); } else { mine.set(id, [e]); } } }
  const paid = new Map<string, number>();
  for (const p of paidTrips(entries, Object.fromEntries(trips.map((t) => [t.number, t.id])))) { paid.set(p.tripId, (paid.get(p.tripId) ?? 0) + p.paise); }
  return trips.map((trip) => {
    const income: TripLine[] = []; const expense: TripLine[] = []; let creditPaise = 0;
    for (const e of [...(mine.get(trip.id) ?? [])].sort((a, b) => a.at.localeCompare(b.at))) {
      const line: TripLine = { id: e.id, day: e.day, what: e.what, note: e.note, account: e.account, paise: e.paise };
      const khata = e.type === "lend" || e.type === "borrow" || e.type === "lend_repayment" || e.type === "borrow_repayment";
      if (khata && !e.moved) { if (e.type === "lend") { creditPaise += e.paise; income.push(line); } else if (e.type === "borrow" && valueOf(e.tags, "veh:")) { expense.push(line); } } else if (IN.has(e.type)) { income.push(line); } else if (OUT.has(e.type)) { expense.push(line); }
    }
    const sum = (l: readonly TripLine[]) => l.reduce((s, x) => s + x.paise, 0);
    const earnedPaise = sum(income); const spentPaise = sum(expense); const profitPaise = earnedPaise - spentPaise - trip.hireDuePaise;
    const paidPaise = Math.min(creditPaise, paid.get(trip.id) ?? 0); const days = tripDays(trip.date, trip.endDate, trip.open, today);
    return { trip, income, expense, earnedPaise, spentPaise, profitPaise, creditPaise, paidPaise, duePaise: creditPaise - paidPaise, unwrittenPaise: Math.max(0, trip.freightPaise - earnedPaise), days, perDayPaise: days > 0 ? Math.round(profitPaise / days) : 0 };
  });
}

export interface TripTotals { trips: number; earnedPaise: number; spentPaise: number; profitPaise: number; duePaise: number; unwrittenPaise: number; days: number; perDayPaise: number }
export function tripTotals(sheets: readonly TripSheet[]): TripTotals {
  const t: TripTotals = { trips: sheets.length, earnedPaise: 0, spentPaise: 0, profitPaise: 0, duePaise: 0, unwrittenPaise: 0, days: 0, perDayPaise: 0 };
  for (const s of sheets) { t.earnedPaise += s.earnedPaise; t.spentPaise += s.spentPaise + s.trip.hireDuePaise; t.profitPaise += s.profitPaise; t.duePaise += s.duePaise; t.unwrittenPaise += s.unwrittenPaise; t.days += s.days; }
  t.perDayPaise = t.days > 0 ? Math.round(t.profitPaise / t.days) : 0;
  return t;
}

/* ---- on paper ---- */
export type PaperLang = "en" | "hn" | "hi";
const WORDS = {
  title: ["Trip account", "Trip ka hisaab", "ट्रिप का हिसाब"], report: ["Trips report", "Trip report", "ट्रिप रिपोर्ट"],
  trip: ["Trip", "Trip", "ट्रिप"], route: ["From - To", "Kahan se - kahan", "कहाँ से - कहाँ"], vehicle: ["Vehicle", "Gaadi", "गाड़ी"], start: ["Started", "Shuru", "शुरू"], end: ["Finished", "Khatam", "ख़त्म"], days: ["Days", "Din", "दिन"],
  customer: ["Customer", "Customer", "ग्राहक"], driver: ["Driver", "Driver", "ड्राइवर"], khalasi: ["Khalasi", "Khalasi", "ख़लासी"], material: ["Material", "Maal", "माल"], quantity: ["Quantity", "Kitna", "मात्रा"], rate: ["Rate", "Rate", "रेट"], freight: ["Freight agreed", "Tay bhaada", "तय भाड़ा"],
  income: ["Income", "Income", "आमदनी"], expense: ["Expenses", "Kharcha", "ख़र्च"], date: ["Date", "Tareekh", "तारीख"], what: ["For what", "Kis cheez ka", "किस चीज़ का"], from: ["Paid from", "Kisne diya", "किसने दिया"], into: ["Received in", "Kahan aaya", "कहाँ आया"], amount: ["Amount", "Rakam", "रकम"],
  onUdhaar: ["on udhaar", "udhaar par", "उधार पर"], total: ["Total", "Kul", "कुल"], hire: ["Truck hire to be paid", "Gaadi ka kiraya dena baaki", "गाड़ी का किराया देना बाकी"],
  profit: ["Profit", "Munafa", "मुनाफ़ा"], loss: ["Loss", "Ghata", "घाटा"], both: ["Profit / loss", "Munafa / ghata", "मुनाफ़ा / घाटा"], perDay: ["Per day", "Har din ka", "हर दिन का"], running: ["running", "chal rahi hai", "चल रही है"], notSaid: ["date not written", "tareekh nahi likhi", "तारीख नहीं लिखी"],
  got: ["Received from customer", "Customer se mila", "ग्राहक से मिला"], due: ["Still to come from customer", "Customer se lena baaki", "ग्राहक से लेना बाकी"], unwritten: ["Freight not written yet, so not counted above", "Bhaada abhi likha nahi, upar nahi gina", "भाड़ा अभी लिखा नहीं, ऊपर नहीं गिना"],
  trips: ["Trips", "Trips", "ट्रिप"], none: ["Nothing written", "Kuch nahi likha", "कुछ नहीं लिखा"], byStart: ["A trip is counted in the month it started.", "Trip us mahine mein gini hai jisme shuru hui.", "ट्रिप उस महीने में गिनी है जिसमें शुरू हुई।"],
  print: ["Print / Save as PDF", "Print / PDF save karo", "प्रिंट / PDF सेव करें"],
} as const;
export type PaperWord = keyof typeof WORDS;
export const paperWordOf = (lang: PaperLang, k: PaperWord): string => WORDS[k][lang === "en" ? 0 : lang === "hn" ? 1 : 2];

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c] ?? c);
const day = (iso: string) => (ISO.test(iso) ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}` : "");
export function paperMoney(paise: number): string {
  const p = Math.abs(Math.round(paise)); const r = String(Math.floor(p / 100));
  const head = r.length > 3 ? `${r.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${r.slice(-3)}` : r;
  return `${paise < 0 ? "-" : ""}₹${head}.${String(p % 100).padStart(2, "0")}`;
}

export interface TripPaperOptions {
  lang: PaperLang; business: { name: string; address?: string; phone?: string };
  /** "December 2026", "BR26GC0847"... under the title. */
  about: string;
  /** Every income and expense, or one line for each trip. */
  detailed: boolean;
  /** Ready-made HTML for the foot of the page. */
  footer: string;
  /** On the web page: the button that prints it. */
  button?: boolean;
  /** One trip: the driver's own account under it, as [name, amount] in words. */
  driverRows?: ReadonlyArray<readonly [string, string]>; driverTitle?: string;
}

/** The trips on paper, for the owner. It has the profit in it, so it is not the copy to give a customer. */
export function tripsHtml(sheets: readonly TripSheet[], o: TripPaperOptions): string {
  const w = (k: PaperWord) => esc(paperWordOf(o.lang, k)); const total = tripTotals(sheets);
  const result = (p: number) => `<span class="${p < 0 ? "bad" : "good"}">${w(p < 0 ? "loss" : "profit")} ${paperMoney(Math.abs(p))}</span>`;
  const until = (s: TripSheet) => day(s.trip.endDate) || w(s.trip.open ? "running" : "notSaid");
  const facts = (s: TripSheet) => {
    const t = s.trip;
    const rows: Array<[PaperWord, string]> = [["vehicle", t.vehicle], ["customer", t.customer], ["driver", t.driver], ["khalasi", t.khalasi], ["material", t.material], ["quantity", t.quantity ? `${t.quantity} ${t.unit}` : ""], ["rate", t.rate ? `₹${t.rate}${t.unit ? ` / ${t.unit}` : ""}` : ""], ["freight", t.freightPaise > 0 ? paperMoney(t.freightPaise) : ""]];
    const all: Array<[string, string]> = [...rows.map(([k, v]): [string, string] => [paperWordOf(o.lang, k), v]), ["RST", t.rst], ["Challan", t.challan]];
    return `<div class="facts">${all.filter(([, v]) => v.trim() !== "").map(([k, v]) => `<span><i>${esc(k)}</i> ${esc(v)}</span>`).join("")}</div>`;
  };
  const lines = (list: readonly TripLine[], head: "income" | "expense", extra: string, sum: number) => `<table><tr><th style="width:15%">${w("date")}</th><th>${w(head)}</th><th style="width:26%">${w(head === "income" ? "into" : "from")}</th><th class="n" style="width:20%">${w("amount")}</th></tr>${
    list.length === 0 && !extra ? `<tr><td colspan="4" class="dim">${w("none")}</td></tr>` : list.map((l) => `<tr><td>${day(l.day)}</td><td>${esc(l.what || l.note)}${l.what && l.note && l.note !== l.what ? `<div class="dim">${esc(l.note)}</div>` : ""}</td><td>${l.account ? esc(l.account) : w("onUdhaar")}</td><td class="n">${paperMoney(l.paise)}</td></tr>`).join("")}${extra}<tr class="sum"><td colspan="3">${w("total")}</td><td class="n">${paperMoney(sum)}</td></tr></table>`;
  const full = (s: TripSheet) => `<section><div class="bar"><b>${esc(s.trip.number)} · ${esc(s.trip.from)} → ${esc(s.trip.to)}</b><span>${w("start")} ${day(s.trip.date)} · ${w("end")} ${until(s)}${s.days > 0 ? ` · ${s.days} ${w("days").toLowerCase()}` : ""}</span></div>${facts(s)}
${lines(s.income, "income", "", s.earnedPaise)}
${lines(s.expense, "expense", s.trip.hireDuePaise > 0 ? `<tr><td></td><td>${w("hire")}</td><td></td><td class="n">${paperMoney(s.trip.hireDuePaise)}</td></tr>` : "", s.spentPaise + s.trip.hireDuePaise)}
<table class="end"><tr><td>${w("income")}<b>${paperMoney(s.earnedPaise)}</b></td><td>${w("expense")}<b>${paperMoney(s.spentPaise + s.trip.hireDuePaise)}</b></td><td>${w(s.profitPaise < 0 ? "loss" : "profit")}<b class="${s.profitPaise < 0 ? "bad" : "good"}">${paperMoney(Math.abs(s.profitPaise))}</b></td>${s.days > 0 ? `<td>${w("perDay")} (${s.days} ${w("days").toLowerCase()})<b class="${s.perDayPaise < 0 ? "bad" : "good"}">${paperMoney(s.perDayPaise)}</b></td>` : ""}</tr></table>
${s.creditPaise > 0 ? `<p class="note">${w("got")}: ${paperMoney(s.paidPaise)}${s.duePaise > 0 ? ` · <b>${w("due")}: ${paperMoney(s.duePaise)}</b>` : ""}</p>` : ""}${s.unwrittenPaise > 0 ? `<p class="note">${w("unwritten")}: ${paperMoney(s.unwrittenPaise)}</p>` : ""}</section>`;
  const short = `<table><tr><th>${w("trip")}</th><th>${w("route")}</th><th>${w("vehicle")}</th><th>${w("start")}</th><th>${w("end")}</th><th class="n">${w("days")}</th><th class="n">${w("income")}</th><th class="n">${w("expense")}</th><th class="n">${w("both")}</th></tr>${
    sheets.length === 0 ? `<tr><td colspan="9" class="dim">${w("none")}</td></tr>` : sheets.map((s) => `<tr><td>${esc(s.trip.number)}</td><td>${esc(s.trip.from)} → ${esc(s.trip.to)}</td><td>${esc(s.trip.vehicle)}</td><td class="d">${day(s.trip.date)}</td><td class="d">${until(s)}</td><td class="n">${s.days || ""}</td><td class="n">${paperMoney(s.earnedPaise)}${s.unwrittenPaise > 0 ? "*" : ""}</td><td class="n">${paperMoney(s.spentPaise + s.trip.hireDuePaise)}</td><td class="n">${result(s.profitPaise)}</td></tr>`).join("")
  }<tr class="sum"><td colspan="5">${w("total")} · ${total.trips} ${w("trips").toLowerCase()}</td><td class="n">${total.days || ""}</td><td class="n">${paperMoney(total.earnedPaise)}</td><td class="n">${paperMoney(total.spentPaise)}</td><td class="n">${result(total.profitPaise)}</td></tr></table>${total.unwrittenPaise > 0 ? `<p class="note">* ${w("unwritten")}: ${paperMoney(total.unwrittenPaise)}</p>` : ""}`;
  const many = sheets.length > 1;
  const box = `<table class="end"><tr><td>${w("trips")}<b>${total.trips}</b></td><td>${w("income")}<b>${paperMoney(total.earnedPaise)}</b></td><td>${w("expense")}<b>${paperMoney(total.spentPaise)}</b></td><td>${w(total.profitPaise < 0 ? "loss" : "profit")}<b class="${total.profitPaise < 0 ? "bad" : "good"}">${paperMoney(Math.abs(total.profitPaise))}</b></td>${total.days > 0 ? `<td>${w("perDay")} (${total.days} ${w("days").toLowerCase()})<b>${paperMoney(total.perDayPaise)}</b></td>` : ""}</tr></table>${total.duePaise > 0 ? `<p class="note"><b>${w("due")}: ${paperMoney(total.duePaise)}</b></p>` : ""}`;
  const driver = !many && o.driverRows && o.driverRows.length > 0 ? `<section><div class="bar"><b>${esc(o.driverTitle)}</b></div><table>${o.driverRows.map(([k, v], i) => `<tr${i === (o.driverRows?.length ?? 0) - 1 ? ' class="sum"' : ""}><td>${esc(k)}</td><td class="n">${esc(v)}</td></tr>`).join("")}</table></section>` : "";
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${w(many ? "report" : "title")}</title><style>
body{font-family:Helvetica,Arial,"Noto Sans Devanagari",sans-serif;font-size:11.5px;color:#111;margin:18px 22px}h1{font-size:19px;color:#0b2a5b;margin:0}
.top{display:flex;justify-content:space-between;gap:14px;border-bottom:2px solid #0b2a5b;padding-bottom:8px}.top>div:last-child{text-align:right}
table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #c9d1de;padding:5px 7px;text-align:left;vertical-align:top}th{background:#0b2a5b;color:#fff;font-weight:600}.n{text-align:right;white-space:nowrap}.d{white-space:nowrap}
.sum td{font-weight:bold;background:#e8edf6}.dim{color:#6b7280;font-size:10.5px}.good{color:#047857}.bad{color:#b91c1c}.note{margin:8px 0 0}
.bar{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;background:#e8edf6;border-left:4px solid #0b2a5b;padding:7px 10px;margin-top:18px;font-size:12.5px}.facts{margin-top:8px}.facts span{display:inline-block;margin:0 16px 4px 0}.facts i{font-style:normal;color:#6b7280}
.end td{border:1px solid #0b2a5b;color:#4b5563}.end b{display:block;font-size:14px;color:#111;margin-top:2px}.end b.good{color:#047857}.end b.bad{color:#b91c1c}
.foot{margin-top:22px;color:#6b7280;font-size:9.5px;text-align:right}tr,.end,.bar{page-break-inside:avoid}.bar{page-break-after:avoid}@media print{button{display:none}}</style></head><body>
<div class="top"><div><h1>${esc(o.business.name)}</h1><div>${esc(o.business.address)}</div><div>${esc(o.business.phone)}</div></div><div><b>${w(many || !o.detailed ? "report" : "title")}</b><br>${esc(o.about)}</div></div>
${o.detailed && !many ? "" : box}${o.detailed ? sheets.map(full).join("") : short}${driver}${many || !o.detailed ? `<p class="dim">${w("byStart")}</p>` : ""}
${o.footer}${o.button ? `<p><button onclick="window.print()">${w("print")}</button></p>` : ""}</body></html>`;
}
