/**
 * AQVIK on the web (S72): the read-only books a business shared with its CA.
 * Month totals the way an accountant reads them, the month's entries with
 * account and category names, and a CSV of them. Pure; tested in
 * caBooks.test.ts.
 */
export interface SharedEntry {
  id: string; type: string; amount: number; occurredAt: string; accountId: string | null; counterAccountId: string | null;
  categoryId: string | null; borrowLendId: string | null; note: string | null; tags: string[];
}

export interface SharedBooks {
  grant: { id: string; role: string; profileId: string; profileName: string; status: string };
  ownerName: string;
  profileName: string;
  files: Array<{ name: string; body: unknown; updatedAt: string }>;
  accounts: Array<{ id: string; name: string }>;
  categories: Array<{ id: string; name: string }>;
  entries: SharedEntry[];
}

const LABEL: Record<string, string> = {
  income: "Income", expense: "Expense", transfer: "Transfer", lend: "Credit given", lend_repayment: "Credit received back",
  borrow: "Credit taken", borrow_repayment: "Credit paid back", investment: "Investment",
};
export const typeLabel = (type: string) => LABEL[type] ?? type;

/** Calendar month of an ISO time in India (UTC+5:30): an entry at 23:00 IST on the 31st stays in that month. */
export function istMonth(iso: string): string {
  const t = new Date(new Date(iso).getTime() + 330 * 60_000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
}
export function istDate(iso: string): string {
  const t = new Date(new Date(iso).getTime() + 330 * 60_000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

/** Months that have entries, newest first. */
export const monthsOf = (entries: readonly SharedEntry[]) => [...new Set(entries.map((e) => istMonth(e.occurredAt)))].sort().reverse();

export interface MonthTotals { incomePaise: number; expensePaise: number; creditGivenPaise: number; creditBackPaise: number; netPaise: number; count: number }

export function monthTotals(entries: readonly SharedEntry[], month: string): MonthTotals {
  const inMonth = entries.filter((e) => istMonth(e.occurredAt) === month);
  const sum = (type: string) => inMonth.filter((e) => e.type === type).reduce((s, e) => s + e.amount, 0);
  const incomePaise = sum("income"); const expensePaise = sum("expense");
  return { incomePaise, expensePaise, creditGivenPaise: sum("lend"), creditBackPaise: sum("lend_repayment"), netPaise: incomePaise - expensePaise, count: inMonth.length };
}

/** Spending by category for the month, biggest first. */
export function byCategory(entries: readonly SharedEntry[], month: string, names: ReadonlyMap<string, string>): Array<{ name: string; paise: number }> {
  const m = new Map<string, number>();
  for (const e of entries) {
    if (e.type !== "expense" || istMonth(e.occurredAt) !== month) continue;
    const name = (e.categoryId && names.get(e.categoryId)) || "Uncategorised";
    m.set(name, (m.get(name) ?? 0) + e.amount);
  }
  return [...m.entries()].map(([name, paise]) => ({ name, paise })).sort((a, b) => b.paise - a.paise);
}

const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** The month's entries as CSV (all months when month is ""), oldest first. */
export function entriesCsv(books: Pick<SharedBooks, "entries" | "accounts" | "categories">, month: string): string {
  const acc = new Map(books.accounts.map((a) => [a.id, a.name]));
  const cat = new Map(books.categories.map((c) => [c.id, c.name]));
  const rows = [["Date", "Type", "Amount (Rs)", "Account", "To account", "Category", "Note"]];
  const list = books.entries.filter((e) => !month || istMonth(e.occurredAt) === month).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  for (const e of list) {
    rows.push([istDate(e.occurredAt), typeLabel(e.type), (e.amount / 100).toFixed(2), (e.accountId && acc.get(e.accountId)) || "",
      (e.counterAccountId && acc.get(e.counterAccountId)) || "", (e.categoryId && cat.get(e.categoryId)) || "", (e.note ?? "").replace(/\s+/g, " ").trim()]);
  }
  return rows.map((r) => r.map(cell).join(",")).join("\n") + "\n";
}
