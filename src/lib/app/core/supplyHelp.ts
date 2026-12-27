/**
 * S125: three things a truck owner's supply needs. (1) Trips already on a
 * customer's udhaar go on a supply bill without being asked for twice.
 * (2) A customer pays with diesel or a tyre as well as with money. (3) Work
 * done with somebody else's truck: his hire, what he has been given, what is
 * left. The app (features/supply/supplyHelp.ts) and the website
 * (lib/app/core/supplyHelp.ts) use this same file; change both together. Pure.
 */
export interface KhataRow { type: string; amount: number; /** Cash or bank moved. */ moved: boolean; party: string; tags: readonly string[] }
const after = (tags: readonly string[], prefix: string) => tags.find((t) => t.startsWith(prefix))?.slice(prefix.length) ?? "";
const whole = (v: unknown) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : 0; };

/* ---- trips on a bill ---- */
/** What each trip has on this customer's udhaar already, in paise. */
export function tripsOnKhata(rows: readonly KhataRow[], customerId: string): Map<string, number> {
  const on = new Map<string, number>();
  for (const e of rows) {
    const trip = after(e.tags, "trip:");
    if (!trip || e.moved || e.party !== customerId || (e.type !== "lend" && e.type !== "lend_repayment")) { continue; }
    on.set(trip, (on.get(trip) ?? 0) + (e.type === "lend" ? whole(e.amount) : -whole(e.amount)));
  }
  for (const [id, p] of on) { if (p <= 0) { on.delete(id); } }
  return on;
}
/** Trips whose freight came in money: they are over and are not asked for on a bill. */
export const tripsPaid = (rows: readonly KhataRow[]): Set<string> => new Set(rows.filter((e) => e.type === "income").map((e) => after(e.tags, "trip:")).filter(Boolean));

/** `khata`: the part of a bill's line that is on udhaar through its trip, paise as text. */
export const khataOf = (line: { khata?: unknown }): number => Math.max(0, whole(line.khata));
/** What the bill itself adds to the udhaar: its total, less what its trips have there already. */
export const ownPart = (lines: ReadonlyArray<{ paise: number; khata?: unknown }>): number => lines.reduce((s, l) => s + l.paise - khataOf(l), 0);

export type Span = "month" | "last" | "all" | "dates";
export function spanDays(span: Span, today: string, from = "", to = ""): [string, string] {
  if (span === "all") { return ["0000-00-00", "9999-99-99"]; }
  if (span === "dates") { return [from || "0000-00-00", to || "9999-99-99"]; }
  const y = Number(today.slice(0, 4)); const m = Number(today.slice(5, 7)); const back = span === "last" ? 1 : 0;
  const month = m - back < 1 ? `${y - 1}-12` : `${y}-${String(m - back).padStart(2, "0")}`;
  return [`${month}-01`, `${month}-31`];
}

/* ---- what a customer gives ---- */
export type GaveKind = "money" | "diesel" | "tyre" | "other";
export const GAVE_TAG = "gave:";
export const gaveId = (tags: readonly string[]): string => after(tags, GAVE_TAG);
export const GAVE_CATEGORY: Record<Exclude<GaveKind, "money">, string> = { diesel: "Vehicle / Diesel & fuel", tyre: "Vehicle / Tyres", other: "Other Expense" };
export interface GavePlan { type: "lend_repayment" | "expense"; amount: number; accountId: string; borrowLendId?: string; category?: string; note: string; tags: string[] }
/**
 * Money is one entry. Diesel or a tyre is two of the same amount on the same
 * account: it comes off what the customer owes, and it is a cost of the truck.
 * The account ends where it was, and no profit is made up.
 */
export function gavePlans(g: { kind: GaveKind; paise: number; accountId: string; customerId: string; vehicleId?: string; note: string; pair: string }): GavePlan[] {
  const cust = ["book:shop", `cust:${g.customerId}`];
  if (g.kind === "money") { return [{ type: "lend_repayment", amount: g.paise, accountId: g.accountId, borrowLendId: g.customerId, note: g.note, tags: cust }]; }
  return [
    { type: "lend_repayment", amount: g.paise, accountId: g.accountId, borrowLendId: g.customerId, note: g.note, tags: [...cust, GAVE_TAG + g.pair] },
    { type: "expense", amount: g.paise, accountId: g.accountId, category: GAVE_CATEGORY[g.kind], note: g.note, tags: ["book:shop", ...(g.vehicleId ? [`veh:${g.vehicleId}`] : []), GAVE_TAG + g.pair] },
  ];
}
/** The account the two entries of goods pass through: cash, else the first one. */
export const passAccount = (accounts: ReadonlyArray<{ id: string; type?: string }>): string => (accounts.find((a) => a.type === "cash") ?? accounts[0])?.id ?? "";

/* ---- somebody else's truck ---- */
export interface Hire { owner?: unknown; amount?: unknown; paid?: unknown; /** Given so far, in paise. */ paidPaise?: unknown }
const rupees = (v: unknown) => { const t = String(v ?? "").replace(/,/g, "").trim(); return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : 0; };
export function hireState(hire: Hire | null | undefined): { owner: string; amountPaise: number; paidPaise: number; leftPaise: number } {
  const amountPaise = rupees(hire?.amount); const paidPaise = hire?.paid === true ? Math.max(amountPaise, whole(hire?.paidPaise)) : Math.max(0, whole(hire?.paidPaise));
  return { owner: String(hire?.owner ?? "").trim(), amountPaise, paidPaise, leftPaise: Math.max(0, amountPaise - paidPaise) };
}
/** The hire after more was given (or, below zero, taken back), or with another amount agreed. */
export function hireAfter<T extends Hire>(hire: T, addPaise: number, amount = String(hire.amount ?? "")): T & { amount: string; paid: boolean; paidPaise: number } {
  const paidPaise = Math.max(0, hireState(hire).paidPaise + addPaise);
  return { ...hire, amount, paidPaise, paid: paidPaise > 0 && paidPaise >= rupees(amount) };
}
export const HIRE_TAG = "hire:";
export const hireTrip = (tags: readonly string[]): string => after(tags, HIRE_TAG);

export interface OwnerDue { owner: string; paise: number; trips: Array<{ id: string; number: string; paise: number }> }
/** What each truck owner is still to be given, the most first. The same name written twice is one man. */
export function ownersDue(trips: ReadonlyArray<{ id: string; number: string; hire?: Hire | null }>): OwnerDue[] {
  const by = new Map<string, OwnerDue>();
  for (const t of trips) {
    const h = hireState(t.hire); if (h.leftPaise <= 0) { continue; }
    const key = h.owner.toLowerCase().replace(/\s+/g, " "); const o = by.get(key) ?? { owner: h.owner, paise: 0, trips: [] };
    o.paise += h.leftPaise; o.trips.push({ id: t.id, number: t.number, paise: h.leftPaise }); by.set(key, o);
  }
  return [...by.values()].sort((a, b) => b.paise - a.paise);
}
