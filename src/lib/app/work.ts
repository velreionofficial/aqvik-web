/**
 * AQVIK on the web (S51) - a freelancer's client work, the same rules as the
 * app's features/freelance/work.ts (kept identical so a job made on either
 * side reads the same). Pure; tested in work.test.ts.
 *
 * A freelancer thinks in pieces of client work: this client,
 * this job, this much, paid or still pending, and how much the
 * client cut as TDS. One list answers the questions a freelancer
 * actually has: who still owes me, how much came in this year,
 * how much TDS I can claim back, and what the 50% presumptive
 * figure for the return is.
 *
 * The work list is a small file (like trips). Money only moves
 * when a job is marked paid: the amount that reached the account
 * is written as ordinary income in the freelance profile, tagged
 * with the client and the job. Nothing new is asked of the Kernel.
 *
 * Pure functions only.
 **/

export const WORK_TAG_PREFIX = "work:";
export const workTag = (id: string) => `${WORK_TAG_PREFIX}${id}`;

/** The seeded income category for a freelance job (db/sqlite.ts). */
export const WORK_CATEGORY = "Freelance / Project";

/** TDS rates offered as chips. 10% is professional or technical fees; 2% is contract work; 1% is some contract payments. */
export const TDS_RATES: readonly number[] = [0, 1, 2, 10];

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
    status: "pending" | "paid";
    /** Set when paid. */
    paidOn?: string;
    receivedPaise?: number;
    tdsPaise?: number;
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
}

export type WorkProblem = "title" | "amount" | "tds" | "due";
export type PaidProblem = "received" | "tooMuch" | "account";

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

/** What should reach the account: the fee less TDS. */
export function expectedReceipt(item: Pick<WorkItem, "amount" | "tdsRate">): number {
    const billed = billedPaise(item);
    return billed - tdsFor(billed, item.tdsRate);
}

/**
 * Checks a payment. A client can pay less than expected (a part payment
 * or an extra cut); the gap below the fee is taken as TDS only up to the
 * rate agreed, so a short payment is not hidden as tax.
 */
export function paidProblem(item: WorkItem, receivedText: string, accountId: string): PaidProblem | null {
    const received = toPaise(receivedText);
    if (received === null || received <= 0) { return "received"; }
    if (received > billedPaise(item)) { return "tooMuch"; }
    if (!accountId) { return "account"; }
    return null;
}

/** The TDS recorded for a payment: what the client cut, but never more than the agreed rate. */
export function tdsOnPayment(item: WorkItem, receivedPaise: number): number {
    const billed = billedPaise(item);
    return Math.max(0, Math.min(billed - receivedPaise, tdsFor(billed, item.tdsRate)));
}

export interface PlannedIncome {
    type: "income";
    amount: number;
    accountId: string;
    note: string;
    tags: string[];
}

/** The income written when a job is paid: only the money that reached the account. The profile tags are added by the caller. */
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
}

/** Everything the summary card shows. `today` is yyyy-mm-dd. */
export function workSummary(items: readonly WorkItem[], today: string): WorkSummary {
    const taxYear = taxYearOf(today);
    let pendingPaise = 0, pendingCount = 0, overdueCount = 0, receivedPaise = 0, tdsPaise = 0;
    for (const item of items) {
        if (item.status === "pending") {
            pendingPaise += expectedReceipt(item);
            pendingCount += 1;
            if (item.dueDate && item.dueDate < today) { overdueCount += 1; }
            continue;
        }
        if (!item.paidOn || taxYearOf(item.paidOn) !== taxYear) { continue; }
        receivedPaise += item.receivedPaise ?? 0;
        tdsPaise += item.tdsPaise ?? 0;
    }
    const grossPaise = receivedPaise + tdsPaise;
    return {
        taxYear, pendingPaise, pendingCount, overdueCount, grossPaise, receivedPaise, tdsPaise,
        presumptivePaise: Math.round(grossPaise * PRESUMPTIVE_RATE), limit: limitState(grossPaise),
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
        if (item.status === "pending") { row.pendingPaise += expectedReceipt(item); }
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
        out.push({
            id: r.id, number: typeof r.number === "string" ? r.number : "", date: r.date,
            clientId: typeof r.clientId === "string" ? r.clientId : "", clientName: typeof r.clientName === "string" ? r.clientName : "",
            title: r.title, amount: r.amount, tdsRate: Number.isFinite(Number(r.tdsRate)) ? Number(r.tdsRate) : 0,
            dueDate: typeof r.dueDate === "string" && DATE_RE.test(r.dueDate) ? r.dueDate : "",
            status,
            ...(status === "paid" ? {
                paidOn: typeof r.paidOn === "string" && DATE_RE.test(r.paidOn) ? r.paidOn : r.date,
                receivedPaise: Math.max(0, Math.round(Number(r.receivedPaise) || 0)),
                tdsPaise: Math.max(0, Math.round(Number(r.tdsPaise) || 0)),
            } : {}),
            createdAt: typeof r.createdAt === "string" ? r.createdAt : "",
            updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : "",
        });
    }
    return out;
}

/* ---- The file the app keeps ("client-work.json": { nextSeq, items }), updated from the website ---- */

export interface WorkFile { nextSeq: number; items: WorkItem[] }

export function readWorkFile(body: unknown): WorkFile {
  const b = (body && typeof body === "object" && !Array.isArray(body) ? body : {}) as { nextSeq?: unknown; items?: unknown };
  const seq = Number(b.nextSeq);
  return { nextSeq: Number.isFinite(seq) && seq > 0 ? Math.floor(seq) : 1, items: parseWorkItems(b.items) };
}

/** A new job added to the file (the caller has checked workProblem). */
export function withNewWork(body: unknown, draft: WorkDraft, id: string, now: string): { next: WorkFile; result: WorkItem } {
  const file = readWorkFile(body);
  const item: WorkItem = {
    id, number: workNumber(file.nextSeq), date: draft.date, clientId: draft.clientId, clientName: draft.clientName.trim(),
    title: draft.title.trim(), amount: draft.amount.replace(/,/g, "").trim(), tdsRate: draft.tdsRate, dueDate: draft.dueDate,
    status: "pending", createdAt: now, updatedAt: now,
  };
  return { next: { nextSeq: file.nextSeq + 1, items: [...file.items, item] }, result: item };
}

/** The job marked paid, with the TDS the client cut. Null when it is not there or already paid. */
export function withWorkPaid(body: unknown, id: string, receivedPaise: number, paidOn: string, now: string): WorkFile | null {
  const file = readWorkFile(body);
  const item = file.items.find((i) => i.id === id);
  if (!item || item.status !== "pending") return null;
  return {
    ...file,
    items: file.items.map((i) => (i.id === id
      ? { ...i, status: "paid" as const, paidOn, receivedPaise, tdsPaise: tdsOnPayment(i, receivedPaise), updatedAt: now }
      : i)),
  };
}
