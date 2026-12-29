/* eslint-disable @typescript-eslint/ban-ts-comment -- a word-for-word copy of the app's file; see the note below */
// @ts-nocheck - copied word for word from the app, whose compiler does not ask for a check on every list read; the app's own tests and this site's cover it.
/**
 * A freelancer's client work (S51, S151): the app's features/freelance/work.ts,
 * so a job made on either side reads the same. Change both together. Pure.
 */
export const WORK_TAG_PREFIX = "work:";
export const workTag = (id: string) => `${WORK_TAG_PREFIX}${id}`;

/** The seeded income category for a freelance job (db/sqlite.ts). */
export const WORK_CATEGORY = "Freelance / Project";

/** TDS rates offered as chips. 10% is professional or technical fees; 2% is contract work; 1% is some contract payments. */
export const TDS_RATES: readonly number[] = [0, 1, 2, 10];
/** GST a registered freelancer adds: none (not registered, or a client abroad under LUT), or the 18% most services carry. */
export const WORK_GST_RATES: readonly number[] = [0, 18];

/** One time the client paid. TDS and GST are this payment's share, so a year's figures count only what came in it. */
export interface WorkPayment { id: string; on: string; receivedPaise: number; tdsPaise: number; gstPaise: number; /** The income entry behind it. */ eventId?: string }

export interface WorkItem {
    id: string;
    /** "W-0007": counts up per profile. */
    number: string;
    /** yyyy-mm-dd: when the work was billed. */
    date: string;
    /** Optional: the client from Customers, so their account shows the money too. */
    clientId: string;
    clientName: string;
    title: string;
    /** The fee billed, in rupees as typed (before any TDS). */
    amount: string;
    /** TDS the client deducts, in percent (0 = none). */
    tdsRate: number;
    /** yyyy-mm-dd, optional: when the client should pay. */
    dueDate: string;
    /** "paid": settled, nothing more to come. */
    status: "pending" | "paid";
    /** The last payment's day, and all payments together. */
    paidOn?: string;
    receivedPaise?: number;
    tdsPaise?: number;
    /** GST charged on the fee, in percent; missing = none. */
    gstRate?: number;
    payments?: WorkPayment[];
    /** What the freelancer agreed not to ask for any more. */
    letGoPaise?: number;
    /** The bill made for this job. */
    billNumber?: string;
    /** The day the client was last reminded from here. */
    remindedOn?: string;
    createdAt: string;
    updatedAt: string;
}

export interface WorkDraft {
    date: string;
    clientId: string;
    clientName: string;
    title: string;
    amount: string;
    tdsRate: number;
    dueDate: string;
    gstRate?: number;
}

export type WorkProblem = "title" | "amount" | "tds" | "due" | "less";
export type PaidProblem = "received" | "tooMuch" | "account" | "tdsTooMuch";
/** Less came than expected: the rest comes later, the client cut it as TDS, or it is let go. */
export type RestAs = "later" | "tds" | "letgo";
/** The most a client can cut: 20% when he has no PAN of yours. More than that is not TDS. */
export const MAX_TDS_RATE = 20;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Rupees as typed to paise; "" is 0; anything else unreadable is null. */
export function toPaise(rupees: string): number | null {
    const text = String(rupees ?? "").replace(/,/g, "").trim();
    if (text === "") { return 0; }
    if (!/^\d+(\.\d{1,2})?$/.test(text)) { return null; }
    return Math.round(Number(text) * 100);
}

export const workNumber = (sequence: number) => `W-${String(Math.max(1, sequence)).padStart(4, "0")}`;

export function workProblem(draft: WorkDraft): WorkProblem | null {
    if (!draft.title.trim()) { return "title"; }
    const amount = toPaise(draft.amount);
    if (amount === null || amount <= 0) { return "amount"; }
    if (!Number.isFinite(draft.tdsRate) || draft.tdsRate < 0 || draft.tdsRate > 30) { return "tds"; }
    if (draft.dueDate && (!DATE_RE.test(draft.dueDate) || draft.dueDate < draft.date)) { return "due"; }
    return null;
}

/** The TDS a client cuts from a fee, rounded to the paisa. */
export const tdsFor = (amountPaise: number, ratePercent: number) => Math.round((amountPaise * ratePercent) / 100);

export const billedPaise = (item: Pick<WorkItem, "amount">) => toPaise(item.amount) ?? 0;

export const gstPaiseOf = (item: Pick<WorkItem, "amount" | "gstRate">) => Math.round((billedPaise(item) * (item.gstRate ?? 0)) / 100);
/** What the client is asked for: the fee and its GST. */
export const totalPaiseOf = (item: Pick<WorkItem, "amount" | "gstRate">) => billedPaise(item) + gstPaiseOf(item);

/** What should reach the account in all: the fee and its GST, less TDS. */
export function expectedReceipt(item: Pick<WorkItem, "amount" | "tdsRate" | "gstRate">): number {
    return totalPaiseOf(item) - tdsFor(billedPaise(item), item.tdsRate);
}

export interface Left { /** Still to be settled, TDS included. */ grossPaise: number; /** Still to reach the account. */ netPaise: number; tdsPaise: number; gstPaise: number }
/** What is still to come on a job, after every payment so far. */
export function leftOf(item: WorkItem): Left {
    if (item.status === "paid") { return { grossPaise: 0, netPaise: 0, tdsPaise: 0, gstPaise: 0 }; }
    const paid = item.payments ?? [];
    const sum = (key: "receivedPaise" | "tdsPaise" | "gstPaise") => paid.reduce((s, p) => s + p[key], 0);
    const grossPaise = Math.max(0, totalPaiseOf(item) - sum("receivedPaise") - sum("tdsPaise"));
    const tdsPaise = Math.min(grossPaise, Math.max(0, tdsFor(billedPaise(item), item.tdsRate) - sum("tdsPaise")));
    return { grossPaise, netPaise: grossPaise - tdsPaise, tdsPaise, gstPaise: Math.min(grossPaise, Math.max(0, gstPaiseOf(item) - sum("gstPaise"))) };
}

/** A payment as it would be kept: its TDS and GST, and what is left after it. */
export function planPayment(item: WorkItem, receivedPaise: number, rest: RestAs): { tdsPaise: number; gstPaise: number; leftPaise: number; letGoPaise: number } {
    const left = leftOf(item);
    const short = left.netPaise - receivedPaise;
    /* All of it came, or more than expected because the client cut less TDS. */
    if (short <= 0) { return { tdsPaise: Math.max(0, Math.min(left.tdsPaise, left.grossPaise - receivedPaise)), gstPaise: left.gstPaise, leftPaise: 0, letGoPaise: 0 }; }
    if (rest === "tds") { return { tdsPaise: left.grossPaise - receivedPaise, gstPaise: left.gstPaise, leftPaise: 0, letGoPaise: 0 }; }
    /* A part: its own share of the TDS and the GST, so what is left stays exact to the paisa. */
    const share = left.netPaise > 0 ? receivedPaise / left.netPaise : 0;
    const tdsPaise = Math.round(left.tdsPaise * share);
    const gstPaise = Math.round(left.gstPaise * share);
    return rest === "letgo" ? { tdsPaise, gstPaise, leftPaise: 0, letGoPaise: left.grossPaise - receivedPaise - tdsPaise } : { tdsPaise, gstPaise, leftPaise: short, letGoPaise: 0 };
}

/** Checks a payment before it is written. */
export function paidProblem(item: WorkItem, receivedText: string, accountId: string, rest: RestAs = "later"): PaidProblem | null {
    const received = toPaise(receivedText);
    const left = leftOf(item);
    if (received === null || received <= 0) { return "received"; }
    if (received > left.grossPaise) { return "tooMuch"; }
    if (rest === "tds" && received < left.netPaise) {
        const cut = (item.payments ?? []).reduce((s, p) => s + p.tdsPaise, 0) + left.grossPaise - received;
        if (cut > tdsFor(billedPaise(item), MAX_TDS_RATE)) { return "tdsTooMuch"; }
    }
    if (!accountId) { return "account"; }
    return null;
}

/** The totals and the status that follow from a job's payments. */
export function settled(item: WorkItem): WorkItem {
    const payments = [...(item.payments ?? [])].sort((a, b) => a.on.localeCompare(b.on));
    const open: WorkItem = { ...item, payments, status: "pending" };
    delete open.paidOn; delete open.receivedPaise; delete open.tdsPaise;
    if (payments.length === 0) { delete open.payments; delete open.letGoPaise; return open; }
    const totals = { payments, paidOn: payments[payments.length - 1].on, receivedPaise: payments.reduce((s, p) => s + p.receivedPaise, 0), tdsPaise: payments.reduce((s, p) => s + p.tdsPaise, 0) };
    return { ...open, ...totals, status: leftOf(open).netPaise <= (item.letGoPaise ?? 0) ? "paid" : "pending" };
}

export function withPayment(item: WorkItem, p: { id: string; on: string; receivedPaise: number; rest: RestAs; eventId?: string }): WorkItem {
    const plan = planPayment(item, p.receivedPaise, p.rest);
    const payment: WorkPayment = { id: p.id, on: p.on, receivedPaise: p.receivedPaise, tdsPaise: plan.tdsPaise, gstPaise: plan.gstPaise, ...(p.eventId ? { eventId: p.eventId } : {}) };
    return settled({ ...item, payments: [...(item.payments ?? []), payment], ...(plan.letGoPaise > 0 ? { letGoPaise: plan.letGoPaise } : {}) });
}

/** A payment taken back: the job is open again for what it covered, and nothing is let go any more. */
export function withoutPayment(item: WorkItem, paymentId: string): WorkItem {
    const next = { ...item, payments: (item.payments ?? []).filter((p) => p.id !== paymentId) };
    delete next.letGoPaise;
    return settled(next);
}

/** A payment's entry was corrected on another page, its amount or its day: the job follows it. */
export function withPaymentAmount(item: WorkItem, paymentId: string, eventId: string, amountPaise: number, day?: string): WorkItem {
    const old = (item.payments ?? []).find((p) => p.id === paymentId);
    if (!old) { return item; }
    const on = day && DATE_RE.test(day) ? day : old.on;
    if (old.receivedPaise === amountPaise) { return settled({ ...item, payments: (item.payments ?? []).map((p) => (p.id === paymentId ? { ...p, eventId, on } : p)) }); }
    return withPayment(withoutPayment(item, paymentId), { id: paymentId, on, receivedPaise: amountPaise, rest: "later", eventId });
}

/** A job changed after it was written. Its fee cannot go below what has already been paid. */
export function editProblem(item: WorkItem, draft: WorkDraft): WorkProblem | null {
    const problem = workProblem(draft);
    if (problem) { return problem; }
    const paid = (item.payments ?? []).reduce((s, p) => s + p.receivedPaise + p.tdsPaise, 0);
    return paid > totalPaiseOf({ amount: draft.amount.replace(/,/g, "").trim(), gstRate: draft.gstRate }) ? "less" : null;
}
export function edited(item: WorkItem, draft: WorkDraft): WorkItem {
    const next: WorkItem = {
        ...item, date: draft.date, clientId: draft.clientId, clientName: draft.clientName.trim(), title: draft.title.trim(),
        amount: draft.amount.replace(/,/g, "").trim(), tdsRate: draft.tdsRate, dueDate: draft.dueDate,
    };
    if (draft.gstRate) { next.gstRate = draft.gstRate; } else { delete next.gstRate; }
    /* What was let go was of the old fee. */
    if (totalPaiseOf(next) !== totalPaiseOf(item)) { delete next.letGoPaise; }
    return settled(next);
}

export interface PlannedIncome {
    type: "income";
    amount: number;
    accountId: string;
    note: string;
    tags: string[];
}

/**
 * The job as one line of a bill. `gst`: for a tax invoice, which carries the
 * rate; the SAC is asked on the invoice, as it depends on the profession.
 */
export function billLineOf(item: WorkItem, gst: boolean) {
    return {
        id: `work-${item.id}`, kind: "service" as const, category: "", description: item.title, details: "", hsn: "", quantity: "1", unit: "NOS",
        pricing: "rate" as const, rate: item.amount, amount: "", discount: "", gstRate: gst ? String(item.gstRate ?? 0) : "0", customRate: "",
    };
}

/** The income written when a job is paid: only the money that reached the account. */
export function planPaidIncome(item: WorkItem, receivedPaise: number, accountId: string): PlannedIncome {
    return {
        type: "income",
        amount: receivedPaise,
        accountId,
        note: `${item.number} ${item.title.trim()}${item.clientName ? ` - ${item.clientName}` : ""}`,
        tags: [...(item.clientId ? [`cust:${item.clientId}`] : []), workTag(item.id)],
    };
}

/** The tax year (April to March) a date falls in, by its starting year: 2026-11-03 -> 2026. */
export function taxYearOf(date: string): number {
    const year = Number(date.slice(0, 4));
    const month = Number(date.slice(5, 7));
    return month >= 4 ? year : year - 1;
}

export const taxYearLabel = (startYear: number) => `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;

/** Presumptive scheme for professionals: 50% of receipts is the income; open up to 50 lakh, or 75 lakh when cash is at most 5%. */
export const PRESUMPTIVE_RATE = 0.5;
export const PRESUMPTIVE_LIMIT_PAISE = 50_00_000 * 100;
export const PRESUMPTIVE_DIGITAL_LIMIT_PAISE = 75_00_000 * 100;
/** A service business must register for GST once a year's receipts, foreign clients' too, pass 20 lakh (10 lakh in a few states). */
export const GST_LIMIT_PAISE = 20_00_000 * 100;
export type GstState = "ok" | "near" | "over";
export const gstState = (grossPaise: number): GstState => (grossPaise > GST_LIMIT_PAISE ? "over" : grossPaise >= GST_LIMIT_PAISE * 0.8 ? "near" : "ok");

export type LimitState = "ok" | "near" | "overBase" | "over";

export function limitState(grossPaise: number): LimitState {
    if (grossPaise > PRESUMPTIVE_DIGITAL_LIMIT_PAISE) { return "over"; }
    if (grossPaise > PRESUMPTIVE_LIMIT_PAISE) { return "overBase"; }
    if (grossPaise >= PRESUMPTIVE_LIMIT_PAISE * 0.8) { return "near"; }
    return "ok";
}

export interface WorkSummary {
    taxYear: number;
    pendingPaise: number;
    pendingCount: number;
    overdueCount: number;
    /** Paid this tax year, before TDS: the gross receipts the return counts. */
    grossPaise: number;
    /** What actually reached the accounts this tax year. */
    receivedPaise: number;
    /** TDS cut this tax year: claimed back against the tax due. */
    tdsPaise: number;
    /** 50% of the gross receipts. */
    presumptivePaise: number;
    limit: LimitState;
    gst: GstState;
    /** Reached the accounts this month. */
    monthPaise: number;
    /** Past its date and still to come. */
    overduePaise: number;
}

export const isOverdue = (item: WorkItem, today: string): boolean => item.status === "pending" && item.dueDate !== "" && item.dueDate < today;

/** Everything the summary card shows. `today` is yyyy-mm-dd. */
export function workSummary(items: readonly WorkItem[], today: string): WorkSummary {
    const taxYear = taxYearOf(today);
    let pendingPaise = 0, pendingCount = 0, overdueCount = 0, overduePaise = 0, receivedPaise = 0, tdsPaise = 0, gstPaise = 0, monthPaise = 0;
    for (const item of items) {
        if (item.status === "pending") {
            const left = leftOf(item).netPaise;
            pendingPaise += left;
            pendingCount += 1;
            if (isOverdue(item, today)) { overdueCount += 1; overduePaise += left; }
        }
        for (const p of item.payments ?? []) {
            if (p.on.slice(0, 7) === today.slice(0, 7)) { monthPaise += p.receivedPaise; }
            if (taxYearOf(p.on) !== taxYear) { continue; }
            receivedPaise += p.receivedPaise;
            tdsPaise += p.tdsPaise;
            gstPaise += p.gstPaise;
        }
    }
    /* GST belongs to the government: it is no receipt of the freelancer's. */
    const grossPaise = receivedPaise + tdsPaise - gstPaise;
    return {
        taxYear, pendingPaise, pendingCount, overdueCount, grossPaise, receivedPaise, tdsPaise,
        presumptivePaise: Math.round(grossPaise * PRESUMPTIVE_RATE), limit: limitState(grossPaise), gst: gstState(grossPaise), monthPaise, overduePaise,
    };
}

export interface ClientTotal { clientId: string; clientName: string; billedPaise: number; pendingPaise: number; jobs: number }

/** Per client, biggest pending first, then biggest billed. Work with no client is grouped as "". */
export function clientTotals(items: readonly WorkItem[]): ClientTotal[] {
    const map = new Map<string, ClientTotal>();
    for (const item of items) {
        const key = item.clientId || `name:${item.clientName.trim().toLowerCase()}`;
        const row = map.get(key) ?? { clientId: item.clientId, clientName: item.clientName.trim(), billedPaise: 0, pendingPaise: 0, jobs: 0 };
        row.billedPaise += billedPaise(item);
        row.pendingPaise += leftOf(item).netPaise;
        row.jobs += 1;
        map.set(key, row);
    }
    return [...map.values()].sort((a, b) => b.pendingPaise - a.pendingPaise || b.billedPaise - a.billedPaise);
}

/** Pending first (oldest due first), then paid (newest first). */
export function orderWork(items: readonly WorkItem[]): WorkItem[] {
    const pending = items.filter((i) => i.status === "pending")
        .sort((a, b) => (a.dueDate || a.date).localeCompare(b.dueDate || b.date));
    const paid = items.filter((i) => i.status === "paid")
        .sort((a, b) => (b.paidOn ?? b.date).localeCompare(a.paidOn ?? a.date));
    return [...pending, ...paid];
}

/** A stored list back to items; anything malformed is dropped rather than shown wrong. */
export function parseWorkItems(raw: unknown): WorkItem[] {
    if (!Array.isArray(raw)) { return []; }
    const out: WorkItem[] = [];
    for (const r of raw as Array<Partial<WorkItem>>) {
        if (!r || typeof r.id !== "string" || typeof r.title !== "string" || typeof r.amount !== "string") { continue; }
        if (typeof r.date !== "string" || !DATE_RE.test(r.date)) { continue; }
        const status = r.status === "paid" ? "paid" : "pending";
        const paise = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
        const day = (v: unknown) => (typeof v === "string" && DATE_RE.test(v) ? v : r.date as string);
        const kept = (Array.isArray(r.payments) ? r.payments as Array<Partial<WorkPayment>> : [])
            .filter((p) => p && typeof p.id === "string" && paise(p.receivedPaise) > 0)
            .map((p): WorkPayment => ({ id: p.id as string, on: day(p.on), receivedPaise: paise(p.receivedPaise), tdsPaise: paise(p.tdsPaise), gstPaise: paise(p.gstPaise), ...(typeof p.eventId === "string" && p.eventId ? { eventId: p.eventId } : {}) }));
        /* A job paid before S151 has one payment, and no list of them. */
        const payments = kept.length > 0 ? kept : status === "paid" ? [{ id: `${r.id}-1`, on: day(r.paidOn), receivedPaise: paise(r.receivedPaise), tdsPaise: paise(r.tdsPaise), gstPaise: 0 }] : [];
        out.push({
            id: r.id, number: typeof r.number === "string" ? r.number : "", date: r.date,
            clientId: typeof r.clientId === "string" ? r.clientId : "", clientName: typeof r.clientName === "string" ? r.clientName : "",
            title: r.title, amount: r.amount, tdsRate: Number.isFinite(Number(r.tdsRate)) ? Number(r.tdsRate) : 0,
            dueDate: typeof r.dueDate === "string" && DATE_RE.test(r.dueDate) ? r.dueDate : "",
            status,
            ...(payments.length > 0 ? {
                payments, paidOn: payments.reduce((d, p) => (p.on > d ? p.on : d), ""),
                receivedPaise: payments.reduce((t, p) => t + p.receivedPaise, 0), tdsPaise: payments.reduce((t, p) => t + p.tdsPaise, 0),
            } : {}),
            ...(Number(r.gstRate) > 0 && Number(r.gstRate) <= 40 ? { gstRate: Number(r.gstRate) } : {}),
            ...(paise(r.letGoPaise) > 0 ? { letGoPaise: paise(r.letGoPaise) } : {}),
            ...(typeof r.billNumber === "string" && r.billNumber ? { billNumber: r.billNumber } : {}),
            ...(typeof r.remindedOn === "string" && DATE_RE.test(r.remindedOn) ? { remindedOn: r.remindedOn } : {}),
            createdAt: typeof r.createdAt === "string" ? r.createdAt : "",
            updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : "",
        });
    }
    return out;
}
