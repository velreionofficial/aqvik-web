/**
 * AQVIK on the web (S61): staff attendance in the app's "attendance.json"
 * ({ marks: { staffId: { yyyy-mm-dd: "P" | "A" | "H" } } }) and the month's
 * pay it gives. A port of the app's features/staff/attendance.ts: unmarked
 * days count as worked, days after today are left out. Pure; tested in
 * attendance.test.ts. Paying the salary stays in the app, where the advance
 * cut and the entry are made together.
 */
export type Mark = "P" | "A" | "H";
export type Marks = Record<string, Record<string, Mark>>;

export function parseMarks(raw: unknown): Marks {
  const out: Marks = {};
  const marks = (raw as { marks?: unknown } | null)?.marks;
  if (!marks || typeof marks !== "object") return out;
  for (const [id, days] of Object.entries(marks as Record<string, unknown>)) {
    if (!days || typeof days !== "object") continue;
    const clean: Record<string, Mark> = {};
    for (const [date, mark] of Object.entries(days as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && (mark === "P" || mark === "A" || mark === "H")) clean[date] = mark;
    }
    out[id] = clean;
  }
  return out;
}

/** The file with one day marked; anything else in the file is kept. */
export function withMarkIn(body: unknown, staffId: string, date: string, mark: Mark): Record<string, unknown> {
  const base = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  const marks = parseMarks(base);
  return { ...base, marks: { ...marks, [staffId]: { ...(marks[staffId] ?? {}), [date]: mark } } };
}

export const daysIn = (month: string) => new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();

/** Rupees as typed to paise, exactly (no float). */
function rupeesToPaise(text: string): number {
  const t = String(text ?? "").replace(/,/g, "").trim();
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(t);
  if (!m) return 0;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

export interface MonthPay { month: string; days: number; absent: number; half: number; paidDays: number; salaryPaise: number; payablePaise: number }

export function monthPay(salaryRupees: string, marks: Record<string, Mark> | undefined, month: string, today: string): MonthPay {
  const days = daysIn(month);
  let absent = 0, half = 0;
  for (const [date, mark] of Object.entries(marks ?? {})) {
    if (date.slice(0, 7) !== month || date > today) continue;
    if (mark === "A") absent += 1; else if (mark === "H") half += 1;
  }
  const salary = rupeesToPaise(salaryRupees);
  const halves = Math.max(0, 2 * days - 2 * absent - half);
  // Half-up rounding of salary x halves / (2 x days), in integers.
  const payable = salary > 0 ? Math.floor((salary * halves * 2 + 2 * days) / (4 * days)) : 0;
  return { month, days, absent, half, paidDays: halves / 2, salaryPaise: salary, payablePaise: payable };
}
