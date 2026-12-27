/*
 * S114: the salary still due to a driver or worker on monthly pay. The app's
 * own file (features/staff/salary.ts) with only this heading changed.
 */
import { mulDivRound, parseScaled } from "./money.ts";

export interface PayTerms {
    salary: string;
    /** The day their pay is counted from (yyyy-mm-dd), "" when the owner has not said. */
    since: string;
    /** What they were paid before a raise: this much up to and including that month. */
    past: Array<{ until: string; salary: string }>;
}
export interface PayMonth { month: string; payablePaise: number; leftPaise: number }
export interface SalaryDue { counted: boolean; months: PayMonth[]; duePaise: number; aheadPaise: number }

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const NEXT = (month: string) => { const y = Number(month.slice(0, 4)); const m = Number(month.slice(5, 7)); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`; };
const BEFORE = (month: string) => { const y = Number(month.slice(0, 4)); const m = Number(month.slice(5, 7)); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`; };
const paiseOf = (rupees: string) => parseScaled(String(rupees ?? ""), 2) ?? 0;

export function readTerms(raw: unknown): Pick<PayTerms, "since" | "past"> {
    const r = (raw && typeof raw === "object" ? raw : {}) as { since?: unknown; past?: unknown };
    const past = (Array.isArray(r.past) ? r.past : []).filter((p): p is { until: string; salary: string } => Boolean(p) && typeof p === "object" && /^\d{4}-\d{2}$/.test(String((p as { until?: unknown }).until)) && typeof (p as { salary?: unknown }).salary === "string")
        .map((p) => ({ until: p.until, salary: p.salary })).sort((a, b) => a.until.localeCompare(b.until));
    return { since: typeof r.since === "string" && DAY.test(r.since) ? r.since : "", past };
}

export const salaryIn = (t: PayTerms, month: string): string => t.past.find((p) => p.until >= month)?.salary ?? t.salary;

/** New pay counts from this month on; the months before it keep the pay they were worked at. */
export function newTerms(old: PayTerms | null, salary: string, since: string, today: string): PayTerms {
    const month = today.slice(0, 7);
    if (!old) { return { salary, since, past: [] }; }
    const until = BEFORE(month);
    const raised = paiseOf(old.salary) > 0 && paiseOf(old.salary) !== paiseOf(salary) && since !== "" && since.slice(0, 7) <= until && !old.past.some((p) => p.until >= until);
    return { salary, since, past: raised ? [...old.past, { until, salary: old.salary }] : old.past };
}

/** One month's pay: a day off for each absence, half for a half day, and nothing for the days before they joined. */
export function payOf(t: PayTerms, marks: Record<string, "P" | "A" | "H"> | undefined, month: string): number {
    const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
    const notYet = t.since.slice(0, 7) === month ? Number(t.since.slice(8, 10)) - 1 : 0;
    let off = 2 * notYet;
    for (const [date, mark] of Object.entries(marks ?? {})) {
        if (date.slice(0, 7) !== month || date < t.since) { continue; }
        if (mark === "A") { off += 2; } else if (mark === "H") { off += 1; }
    }
    return mulDivRound(paiseOf(salaryIn(t, month)), Math.max(0, 2 * days - off), 2 * days);
}

/**
 * What is due for the months that are over. `paid` is every salary payment with
 * its day; it settles the oldest month first, and what is paid beyond that is
 * for the month now running.
 */
export function salaryDue(t: PayTerms, marks: Record<string, "P" | "A" | "H"> | undefined, paid: ReadonlyArray<{ day: string; amount: number }>, today: string): SalaryDue {
    if (!DAY.test(t.since)) { return { counted: false, months: [], duePaise: 0, aheadPaise: 0 }; }
    let money = paid.filter((p) => p.day >= t.since).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const months: PayMonth[] = [];
    const now = today.slice(0, 7);
    for (let month = t.since.slice(0, 7), n = 0; month < now && n < 600; month = NEXT(month), n += 1) {
        const payablePaise = payOf(t, marks, month);
        const settled = Math.min(money, payablePaise);
        money -= settled;
        if (payablePaise > 0) { months.push({ month, payablePaise, leftPaise: payablePaise - settled }); }
    }
    return { counted: true, months, duePaise: months.reduce((sum, m) => sum + m.leftPaise, 0), aheadPaise: money };
}
