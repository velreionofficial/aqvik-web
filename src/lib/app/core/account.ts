/*
 * S115: one customer's hisaab, whole. Supply, other charges and every rupee
 * received (an advance too) go on ONE paper that ends in one figure, and
 * that figure is always the khata's own due: nothing is added up twice. The
 * app has the same file (features/customers/account.ts). Pure; imports nothing.
 */
export interface AccountEntry { id: string; type: string; amount: number; /** Money moved into or out of an account. */ moved: boolean; party: string; tags: string[]; note: string; day: string; at: string; /** The account's name: Cash, SBI. */ mode: string }
export interface Load { date: string; vehicle: string; rst: string; challan: string; place: string; material: string; quantity: string; unit: string; rate: string; gross: string; tare: string; extra: Record<string, string>; amountPaise: number }
export interface AccountBill { id: string; number: string; date: string; live: boolean; tripIds: string[]; /** S125: its trips that are on udhaar by themselves: they are this bill's loads, not more supply. */ khataTrips?: string[]; loads: Load[] }
export interface AccountTrip { id: string; number: string; load: Load }
export interface AccountInput { customerId: string; entries: readonly AccountEntry[]; /** What they owe now, as the khata has it; below zero is an advance. */ duePaise: number; bills: readonly AccountBill[]; trips: readonly AccountTrip[] }

export interface SupplyRow { ref: string; load: Load }
export interface OtherRow { date: string; kind: "hire" | "given" | "less" | "fix"; ref: string; note: string; amountPaise: number }
export interface PaymentRow { date: string; mode: string; note: string; amountPaise: number }
export interface Account {
    from: string; to: string;
    openingPaise: number;
    supply: SupplyRow[]; supplyPaise: number;
    other: OtherRow[]; otherPaise: number;
    payments: PaymentRow[]; receivedPaise: number;
    /** Work paid for on the spot: it was never due, so it is shown but not added. */
    cash: PaymentRow[]; cashPaise: number;
    /** Opening + supply + other. */
    totalPaise: number;
    /** Total less received. Below zero is an advance with the owner. */
    closingPaise: number;
}

const after = (tags: readonly string[], prefix: string) => tags.find((t) => t.startsWith(prefix))?.slice(prefix.length) ?? "";
/** What an entry does to the due, by the khata's own rule. */
export function effectOf(e: Pick<AccountEntry, "type" | "amount">): number {
    const p = Math.round(Number(e.amount) || 0);
    if (e.type === "lend" || e.type === "borrow_repayment") { return p; }
    return e.type === "lend_repayment" || e.type === "borrow" || e.type === "udhaar_adjustment" || e.type === "udhaar_external_borrow" ? -p : 0;
}

type Item = { day: string; at: string; effect: number; bill: string; supply?: SupplyRow[]; other?: OtherRow; payment?: PaymentRow; cash?: PaymentRow };

/** Every entry turned into one thing on the paper. A bill, with all its corrections, is one bill at its present total, on its own date. */
function itemsOf(input: AccountInput): Item[] {
    const items: Item[] = [];
    const bills = new Map<string, { net: number; at: string; day: string; number: string }>();
    const trips = new Map<string, { net: number; at: string; day: string; note: string }>();
    const billOfTrip = new Map(input.bills.filter((b) => b.live).flatMap((b) => (b.khataTrips ?? []).map((t) => [t, b.id] as const)));
    for (const e of input.entries) {
        const mine = e.party === input.customerId;
        const base = { day: e.day, at: e.at, bill: "" };
        if (!mine) {
            if (e.type === "income" && !e.party && e.tags.includes(`cust:${input.customerId}`)) { items.push({ ...base, effect: 0, cash: { date: e.day, mode: e.mode, note: e.note, amountPaise: Math.round(Number(e.amount) || 0) } }); }
            continue;
        }
        const effect = effectOf(e);
        if (effect === 0) { continue; }
        // S119: what they owed before these books began is the previous balance, not a supply or a charge.
        if (e.tags.includes("old:due")) { continue; }
        const trip = after(e.tags, "trip:"); const bill = after(e.tags, "sbill:") || (e.type === "borrow" ? "" : billOfTrip.get(trip) ?? "");
        if (bill && !e.moved) {
            const b = bills.get(bill) ?? { net: 0, at: e.at, day: e.day, number: "" };
            b.net += effect;
            if (e.at < b.at) { b.at = e.at; b.day = e.day; }
            b.number = b.number || (/^Supply bill (\S+)/.exec(e.note)?.[1] ?? "");
            bills.set(bill, b);
        } else if (e.moved && effect < 0) {
            items.push({ ...base, effect, payment: { date: e.day, mode: after(e.tags, "gave:") ? "" : e.mode, note: /^(Payment|Udhaar) received$/i.test(e.note) ? "" : e.note, amountPaise: -effect } });
        } else if (trip && !e.moved && e.type !== "borrow") {
            const t = trips.get(trip) ?? { net: 0, at: e.at, day: e.day, note: e.note };
            t.net += effect; trips.set(trip, t);
        } else {
            const month = after(e.tags, "mon:"); const hire = month !== "" && after(e.tags, "con:") !== "";
            items.push({ ...base, effect, other: { date: e.day, kind: hire ? "hire" : effect > 0 ? "given" : "less", ref: hire ? `${month}|${after(e.tags, "veh:")}` : "", note: hire ? "" : e.note, amountPaise: effect } });
        }
    }
    const plain = (date: string, amountPaise: number): Load => ({ date, vehicle: "", rst: "", challan: "", place: "", material: "", quantity: "", unit: "", rate: "", gross: "", tare: "", extra: {}, amountPaise });
    for (const [id, b] of bills) {
        if (b.net === 0) { continue; }
        const known = input.bills.find((x) => x.id === id);
        const ref = known?.number || b.number; const day = known?.date || b.day;
        const sum = known ? known.loads.reduce((s, l) => s + l.amountPaise, 0) : 0;
        // Loads are listed only when they add up to what the khata charged for the bill; the paper never shows two totals.
        // S125: a trip's freight changed after the bill was made: the bill keeps its loads and the difference is said by itself.
        const differs = known && sum !== b.net && (known.khataTrips ?? []).length > 0;
        const other: OtherRow | undefined = differs ? { date: day, kind: b.net > sum ? "given" : "less", ref: "", note: ref, amountPaise: b.net - sum } : undefined;
        const supply = known && (sum === b.net || differs) ? known.loads.map((load) => ({ ref, load })) : [{ ref, load: plain(day, b.net) }];
        items.push({ day, at: b.at, effect: b.net, bill: id, supply, ...(other ? { other } : {}) });
    }
    for (const [id, t] of trips) {
        if (t.net === 0) { continue; }
        const known = input.trips.find((x) => x.id === id);
        items.push({ day: known?.load.date || t.day, at: t.at, effect: t.net, bill: "", supply: [{ ref: known?.number ?? "", load: known ? { ...known.load, amountPaise: t.net } : { ...plain(t.day, t.net), place: t.note } }] });
    }
    return items.sort((a, b) => a.day.localeCompare(b.day) || a.at.localeCompare(b.at));
}

function total(items: readonly Item[], opening: number, from: string, to: string): Account {
    const supply = items.flatMap((i) => i.supply ?? []); const other = items.flatMap((i) => (i.other ? [i.other] : []));
    const payments = items.flatMap((i) => (i.payment ? [i.payment] : [])); const cash = items.flatMap((i) => (i.cash ? [i.cash] : []));
    const sum = (list: ReadonlyArray<{ amountPaise: number }>) => list.reduce((s, x) => s + x.amountPaise, 0);
    const supplyPaise = sum(supply.map((s) => s.load)); const otherPaise = sum(other); const receivedPaise = sum(payments);
    const totalPaise = opening + supplyPaise + otherPaise;
    return { from, to, openingPaise: opening, supply, supplyPaise, other, otherPaise, payments, receivedPaise, cash, cashPaise: sum(cash), totalPaise, closingPaise: totalPaise - receivedPaise };
}

/** The hisaab from one day to another. Ending today it always closes at exactly what the khata says is due. */
export function customerAccount(input: AccountInput, from: string, to: string): Account {
    const items = itemsOf(input);
    const older = input.duePaise - items.reduce((s, i) => s + i.effect, 0);
    const opening = older + items.filter((i) => i.day < from).reduce((s, i) => s + i.effect, 0);
    return total(items.filter((i) => i.day >= from && i.day <= to), opening, from, to);
}

/**
 * The account printed under one supply bill: what was owed up to the bill
 * before it, this bill, and everything received until the next bill was made
 * (or until today). Null when the bill is not in the khata.
 */
export function billAccount(input: AccountInput, billId: string, today: string): Account | null {
    const items = itemsOf(input);
    const at = items.findIndex((i) => i.bill === billId);
    if (at < 0) { return null; }
    let start = at - 1; while (start >= 0 && items[start]?.bill === "") { start -= 1; }
    let end = at + 1; while (end < items.length && items[end]?.bill === "") { end += 1; }
    const older = input.duePaise - items.reduce((s, i) => s + i.effect, 0);
    const opening = older + items.slice(0, start + 1).reduce((s, i) => s + i.effect, 0);
    return total(items.slice(start + 1, end), opening, items[at]?.day ?? today, items[end]?.day ?? today);
}

/* ---- the paper ---- */
export interface AccountWords {
    statement: string; supplyBill: string; billNo: string; date: string; customer: string; period: string; to: string; asOn: string;
    previous: string; previousAdvance: string; supply: string; thisBill: string; other: string; total: string; received: string; due: string; advance: string; clear: string;
    supplyHead: string; paymentsHead: string; otherHead: string; cashHead: string; cashNote: string; noPayment: string; noSupply: string;
    ref: string; truck: string; rst: string; challan: string; place: string; material: string; gross: string; tare: string; qty: string; rate: string; amount: string; mode: string; details: string;
    hire: string; given: string; less: string; bank: string; notes: string; note: string; forName: string; sign: string; print: string;
}
export interface AccountPaper {
    kind: "statement" | "bill"; words: AccountWords;
    business: { name: string; address: string; phone: string; gstin: string; bankName?: string; accountNumber?: string; ifsc?: string; upiId?: string };
    customer: { name: string; phone?: string };
    billNumber?: string; notes?: string;
    /** Ready HTML of the owner's own, after the payments: a material summary, a pay QR. */
    extra?: string;
    /** False when the khata could not be read: then the bill prints by itself, with no account under it. */
    withAccount: boolean;
    footer: string; button: boolean;
    monthName: (month: string) => string; vehicleName: (id: string) => string;
}

const html = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const dmy = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}` : html(iso));
/** 12345678 paise -> "₹1,23,456.78", grouped the Indian way without help from the phone. */
export function money(paise: number): string {
    const p = Math.abs(Math.round(paise)); const whole = String(Math.floor(p / 100));
    const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ",");
    return `${paise < 0 ? "-" : ""}\u20B9${head ? `${head},` : ""}${whole.slice(-3)}.${String(p % 100).padStart(2, "0")}`;
}
/** A line answered "no" or left empty is not printed. */
const NOT_PRINTED = /^(no|na|n\/a|n\.a\.?|nil|none|nahi|nahin|नहीं|नही|-+)$/i;
const shown = (v: string | undefined) => { const t = (v ?? "").trim(); return NOT_PRINTED.test(t) ? "" : t; };

/** One hisaab on one paper: the four figures first, then what they are made of. */
export function accountHtml(a: Account, p: AccountPaper): string {
    const w = p.words; const bill = p.kind === "bill"; const advance = a.closingPaise < 0;
    type Col = { head: string; n?: boolean; of: (r: SupplyRow) => string };
    const own = [...new Set(a.supply.flatMap((r) => Object.keys(r.load.extra)))].filter((k) => k !== "LR no");
    const cols: Col[] = ([
        ...(bill ? [] : [{ head: w.ref, of: (r: SupplyRow) => r.ref }]),
        { head: w.rst, of: (r) => r.load.rst }, { head: w.challan, of: (r) => r.load.challan }, { head: w.truck, of: (r) => r.load.vehicle }, { head: w.place, of: (r) => r.load.place }, { head: w.material, of: (r) => r.load.material },
        ...own.map((k): Col => ({ head: k, of: (r) => r.load.extra[k] ?? "" })),
        { head: w.gross, n: true, of: (r) => r.load.gross }, { head: w.tare, n: true, of: (r) => r.load.tare },
        { head: w.qty, n: true, of: (r) => (shown(r.load.quantity) ? `${shown(r.load.quantity)} ${r.load.unit}`.trim() : "") }, { head: w.rate, n: true, of: (r) => r.load.rate },
    ] as Col[]).filter((c) => a.supply.some((r) => shown(c.of(r)) !== ""));
    const cell = (v: string, n = false) => `<td${n ? ' class="n"' : ""}>${html(v)}</td>`; const th = (v: string, n = false) => `<th${n ? ' class="n"' : ""}>${html(v)}</th>`;
    const sum = (span: number, paise: number) => `<tr class="sum"><td colspan="${span}">${html(w.total)}</td><td class="n">${money(paise)}</td></tr>`;
    const loads = a.supply.length === 0 ? `<p class="none">${html(w.noSupply)}</p>` : `<table><tr>${th("#")}${th(w.date)}${cols.map((c) => th(c.head, c.n)).join("")}${th(w.amount, true)}</tr>${a.supply.map((r, i) =>
        `<tr>${cell(String(i + 1))}<td class="d">${dmy(r.load.date)}</td>${cols.map((c) => cell(shown(c.of(r)), c.n)).join("")}<td class="n">${money(r.load.amountPaise)}</td></tr>`).join("")}${sum(cols.length + 2, a.supplyPaise)}</table>`;
    const list = (head: string, rows: Array<[string, string, string, number]>, second: string, totalPaise: number) => `<h3>${html(head)}</h3><table><tr>${th(w.date)}${th(second)}${th(w.details)}${th(w.amount, true)}</tr>${rows.map((r) =>
        `<tr><td class="d">${dmy(r[0])}</td>${cell(r[1])}${cell(r[2])}<td class="n">${money(r[3])}</td></tr>`).join("")}${sum(3, totalPaise)}</table>`;
    const pay = (rows: readonly PaymentRow[]) => rows.map((r): [string, string, string, number] => [r.date, r.mode, r.note, r.amountPaise]);
    const others = a.other.map((o): [string, string, string, number] => {
        const [month = "", vehicle = ""] = o.ref.split("|");
        return [o.date, o.kind === "hire" ? w.hire : o.kind === "less" ? w.less : w.given, o.kind === "hire" ? `${p.monthName(month)}${vehicle ? ` · ${p.vehicleName(vehicle)}` : ""}` : o.note, o.amountPaise];
    });
    const line = (label: string, paise: number, sign = "", cls = "") => `<tr${cls ? ` class="${cls}"` : ""}><td>${html(label)}</td><td class="n">${sign}${money(paise)}</td></tr>`;
    const lastWord = a.closingPaise === 0 ? w.clear : advance ? w.advance : w.due;
    const summary = `<table class="acct">${a.openingPaise !== 0 ? line(a.openingPaise < 0 ? w.previousAdvance : w.previous, Math.abs(a.openingPaise), a.openingPaise < 0 ? "− " : "") : ""}${line(bill ? w.thisBill : w.supply, a.supplyPaise, a.openingPaise !== 0 ? "+ " : "")}${a.otherPaise !== 0 ? line(w.other, Math.abs(a.otherPaise), a.otherPaise < 0 ? "− " : "+ ") : ""}
${a.openingPaise !== 0 || a.otherPaise !== 0 ? line(w.total, a.totalPaise, "", "sub") : ""}${line(w.received, a.receivedPaise, "− ")}
<tr class="due"><td>${html(lastWord)}<small>${html(w.asOn)} ${dmy(a.to)}</small></td><td class="n">${money(Math.abs(a.closingPaise))}</td></tr></table>`;
    const b = p.business;
    const bank = [["", b.bankName], ["A/c", b.accountNumber], ["IFSC", b.ifsc], ["UPI", b.upiId]].filter(([, v]) => (v ?? "").trim() !== "").map(([k, v]) => `${k ? `${k}: ` : ""}<b>${html(v)}</b>`).join(" &nbsp; ");
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${html(bill ? p.billNumber : `${w.statement} ${p.customer.name}`)}</title><style>
body{font-family:Helvetica,Arial,"Noto Sans Devanagari",sans-serif;font-size:11px;color:#111;margin:18px 22px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1{font-size:21px;color:#0b2a5b;margin:0 0 2px}h2{font-size:13px;letter-spacing:1px;color:#0b2a5b;margin:0 0 4px}h3{font-size:12px;color:#0b2a5b;margin:16px 0 5px;page-break-after:avoid}
.top{display:flex;justify-content:space-between;gap:18px;border-bottom:3px solid #0b2a5b;padding-bottom:9px}.top div{line-height:1.45}.right{text-align:right}
.to{display:flex;justify-content:space-between;align-items:flex-start;gap:22px;margin-top:12px}.to>div{flex:1}.to .name{font-size:15px;font-weight:bold;margin:2px 0}.muted{color:#5b6472}
table{width:100%;border-collapse:collapse}tr{page-break-inside:avoid}th,td{border:1px solid #c9d1de;padding:4px 6px;text-align:left;vertical-align:top}th{background:#0b2a5b;color:#fff;font-weight:600}.n{text-align:right;white-space:nowrap}.d{white-space:nowrap}
.sum td{font-weight:bold;background:#e8edf6}.acct td{font-size:12px;border-width:0 0 1px;padding:5px 8px}.acct .sub td{font-weight:bold;border-top:1.5px solid #0b2a5b}
.acct .due td{font-weight:bold;font-size:16px;background:#e8edf6;border-top:2px solid #0b2a5b}.acct .due small{display:block;font-size:10px;font-weight:normal;color:#5b6472}.none{color:#5b6472;margin:4px 0}
.end{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-top:26px;page-break-inside:avoid}.sign{text-align:right;padding-top:34px}.foot{margin-top:18px;color:#6b7280;font-size:9px;text-align:right}@media print{button{display:none}}
</style></head><body>
<div class="top"><div><h1>${html(b.name)}</h1><div>${html(b.address)}</div><div>${[b.phone.trim() ? html(b.phone) : "", b.gstin.trim() ? `GSTIN ${html(b.gstin)}` : ""].filter(Boolean).join(" · ")}</div></div>
<div class="right"><h2>${html(bill ? w.supplyBill : w.statement)}</h2>${bill ? `${html(w.billNo)}: <b>${html(p.billNumber)}</b><br>${html(w.date)}: <b>${dmy(a.from)}</b>` : `${html(w.period)}: <b>${dmy(a.from)}</b> ${html(w.to)} <b>${dmy(a.to)}</b>`}</div></div>
<div class="to"><div><span class="muted">${html(w.customer)}</span><div class="name">${html(p.customer.name)}</div>${html(p.customer.phone)}</div>${p.withAccount ? `<div>${summary}</div>` : ""}</div>
<h3>${html(w.supplyHead)}</h3>${loads}
${p.withAccount ? `${others.length > 0 ? list(w.otherHead, others, "", a.otherPaise) : ""}
${a.payments.length > 0 ? list(w.paymentsHead, pay(a.payments), w.mode, a.receivedPaise) : `<h3>${html(w.paymentsHead)}</h3><p class="none">${html(w.noPayment)}</p>`}
${!bill && a.cash.length > 0 ? `${list(w.cashHead, pay(a.cash), w.mode, a.cashPaise)}<p class="none">${html(w.cashNote)}</p>` : ""}` : ""}
${p.extra ?? ""}
${(p.notes ?? "").trim() ? `<p><b>${html(w.notes)}:</b> ${html(p.notes)}</p>` : ""}
<div class="end"><div>${bank ? `<p><span class="muted">${html(w.bank)}</span><br>${bank}</p>` : ""}<p class="muted">${html(w.note)}</p></div><div class="sign">${html(w.forName)} <b>${html(b.name)}</b><br>${html(w.sign)}</div></div>
${p.footer}${p.button ? `<p><button onclick="window.print()">${html(w.print)}</button></p>` : ""}</body></html>`;
}
