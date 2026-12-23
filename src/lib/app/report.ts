/**
 * AQVIK on the web (S51) - a profile's month: earned, spent, left and six
 * months side by side, the same sums as the app's profile report. The
 * website's entries carry no category names, so it shows the totals and
 * the biggest entries instead. Pure; tested in report.test.ts.
 */

export type ReportEntry = { id?: string; type: string; amount: number; occurredAt: string; note?: string };

export const monthOf = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

/**
 * The LOCAL calendar day of an ISO time. Never slice the text: that is the UTC day, and
 * an entry made at 1 a.m. in India would show (and count) under the day before.
 */
export const dayOf = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function lastMonths(today: string, count: number): string[] {
  let y = Number(today.slice(0, 4)); let m = Number(today.slice(5, 7));
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    out.unshift(`${y}-${String(m).padStart(2, "0")}`);
    m -= 1; if (m < 1) { m = 12; y -= 1; }
  }
  return out;
}

export type MonthPoint = { month: string; inPaise: number; outPaise: number };

export function monthTrend(entries: readonly ReportEntry[], months: readonly string[]): MonthPoint[] {
  const map = new Map(months.map((m) => [m, { month: m, inPaise: 0, outPaise: 0 }]));
  for (const e of entries) {
    const p = map.get(monthOf(e.occurredAt));
    if (!p) continue;
    const amount = Math.max(0, Math.round(Number(e.amount) || 0));
    if (e.type === "income") p.inPaise += amount; else if (e.type === "expense") p.outPaise += amount;
  }
  return months.map((m) => map.get(m) as MonthPoint);
}

/** The biggest spending entries of a month, largest first. */
export function biggestSpends(entries: readonly ReportEntry[], month: string, limit = 5): ReportEntry[] {
  return entries.filter((e) => e.type === "expense" && monthOf(e.occurredAt) === month)
    .sort((a, b) => b.amount - a.amount).slice(0, limit);
}

export const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthName = (month: string) => `${MONTHS_SHORT[Number(month.slice(5, 7)) - 1] ?? ""} ${month.slice(0, 4)}`;
