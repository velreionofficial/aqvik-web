/**
 * AQVIK on the web (S117): the money a driver carries. A driver is given
 * cash to load and run, is often paid the freight himself, spends from the
 * same pocket and hands the rest over later. That pocket is an account of
 * its own, so:
 *
 *   given to him       = a transfer into his pocket (it is not spent yet)
 *   freight paid to him = the trip's income, into his pocket
 *   what he spends     = the trip's expense, out of his pocket
 *   what he hands over = a transfer back
 *
 * Nothing is counted as spent before it is, nothing is counted twice, and
 * what is left in the pocket is there when the next trip starts. Pure;
 * tested in driverCash.test.ts.
 */
import { tagsOf } from "./books.ts";
import type { OEntry } from "./overview.ts";
import type { Planned, PushItem, WEntry } from "./writes.ts";
import { editItems } from "./writes.ts";
import { dayOf } from "./report.ts";

export interface Pocket { id: string; name: string; currentBalance: number; driverId?: string }
/** The pocket's name in every list of accounts, on the phone too. */
export const pocketName = (driver: string): string => `${driver.trim()} (driver)`;
/** The driver's pocket: the one kept with him, else the account carrying its name (an older phone may drop the first). */
export function pocketOf<A extends { id: string; name: string }>(staff: { name: string; cashId?: string }, accounts: readonly A[]): A | undefined {
  return accounts.find((a) => a.id === staff.cashId) ?? accounts.find((a) => a.name.trim().toLowerCase() === pocketName(staff.name).toLowerCase());
}
/** Marks money that came with a trip but is not the trip's own earning or cost: a customer's payment, the driver's pay. */
export const WITH = "with:";
export const ofTrip = (e: Pick<OEntry, "tags">, tripId: string): boolean => { const t = tagsOf(e.tags); return t.includes(`trip:${tripId}`) || t.includes(`${WITH}${tripId}`); };

const IN = new Set(["income", "lend_repayment", "borrow"]); const OUT = new Set(["expense", "lend", "borrow_repayment", "bill_payment", "investment"]);
type Row = OEntry & { counterAccountId?: string | null };
/** What an entry does to one account. */
export function moveOf(e: Row, accountId: string): number {
  const p = Math.round(Number(e.amount) || 0);
  if (e.type === "transfer") return (e.counterAccountId === accountId ? p : 0) - (e.accountId === accountId ? p : 0);
  return e.accountId !== accountId ? 0 : IN.has(e.type) ? p : OUT.has(e.type) ? -p : 0;
}

export interface TripCash {
  /** In his pocket when this trip's first money moved: what he carried over. */ beforePaise: number;
  givenPaise: number; freightPaise: number; spentPaise: number; keptPaise: number; returnedPaise: number;
  /** Everything else since then: another trip, another payment. */ otherPaise: number;
  /** In his pocket now. Below zero he has spent his own, and the owner owes him. */ nowPaise: number;
}
/**
 * It always adds up: before + given + freight - spent - kept - returned + other = now.
 * What the khalasi was paid out of it is spent, not kept by the driver.
 * S122: `paid` is how much of a payment was for this trip, by the payment's id: a customer who paid the driver, written on the customer's own page, is this trip's freight too.
 */
export function tripCash(entries: readonly Row[], pocketId: string, tripId: string, nowPaise: number, paid: ReadonlyMap<string, number> = new Map(), driverId = ""): TripCash {
  const out: TripCash = { beforePaise: nowPaise, givenPaise: 0, freightPaise: 0, spentPaise: 0, keptPaise: 0, returnedPaise: 0, otherPaise: 0, nowPaise };
  const mine = entries.filter((e) => moveOf(e, pocketId) !== 0);
  const first = mine.filter((e) => ofTrip(e, tripId) || (paid.get(e.id) ?? 0) > 0).reduce((a, e) => (a === "" || e.occurredAt < a ? e.occurredAt : a), "");
  if (!first) return out;
  for (const e of mine) {
    const move = moveOf(e, pocketId);
    if (!ofTrip(e, tripId)) {
      const mineOfIt = move > 0 ? Math.min(move, paid.get(e.id) ?? 0) : 0; out.freightPaise += mineOfIt; out.beforePaise -= mineOfIt;
      if (e.occurredAt >= first) { out.otherPaise += move - mineOfIt; out.beforePaise -= move - mineOfIt; }
      continue;
    }
    out.beforePaise -= move;
    if (e.type === "transfer") { if (move > 0) out.givenPaise += move; else out.returnedPaise -= move; }
    else if (move > 0) out.freightPaise += move;
    else if (tagsOf(e.tags).some((t) => t.startsWith("pay:")) && (!driverId || tagsOf(e.tags).includes(`staff:${driverId}`))) out.keptPaise -= move;
    else out.spentPaise -= move;
  }
  return out;
}

export interface TripRef { id: string; number: string; vehicleId: string; customerId: string }
const ownTags = (trip: TripRef | null, staffId: string) => ["book:shop", ...(trip ? [`trip:${trip.id}`] : []), `staff:${staffId}`];
export const givePlan = (d: { id: string; name: string }, pocketId: string, from: string, amount: number, trip: TripRef | null, note = ""): Planned =>
  ({ type: "transfer", amount, accountId: from, counterAccountId: pocketId, note: note.trim() || `Trip money to ${d.name}${trip ? ` - ${trip.number}` : ""}`, tags: ownTags(trip, d.id) });

export interface Settle { returned: number; to: string; salary: number; bhatta: number; given: number; from: string; vehicleId: string }
/** Squaring up with a driver: what he handed over, what he kept as pay or allowance, what the owner paid him. The rest simply stays with him. */
export function settlePlans(d: { id: string; name: string }, pocketId: string, s: Settle, trip: TripRef | null): Planned[] {
  const truck = trip?.vehicleId || s.vehicleId; const veh = truck ? [`veh:${truck}`] : []; const at = trip ? ` - ${trip.number}` : "";
  return [
    ...(s.returned > 0 ? [{ type: "transfer", amount: s.returned, accountId: pocketId, counterAccountId: s.to, note: `Given back by ${d.name}${at}`, tags: ownTags(trip, d.id) }] : []),
    // His allowance is this trip's cost; his salary is the month's, only paid out of the same pocket.
    ...(s.bhatta > 0 ? [{ type: "expense", amount: s.bhatta, accountId: pocketId, categoryId: "expense-vehicle-driver-daily-allowance", note: `Daily allowance - ${d.name}`, tags: ["book:shop", ...veh, ...(trip ? [`trip:${trip.id}`] : []), `staff:${d.id}`, "pay:bhatta"] }] : []),
    ...(s.salary > 0 ? [{ type: "expense", amount: s.salary, accountId: pocketId, categoryId: "expense-vehicle-driver-pay", note: `Salary - ${d.name}`, tags: ["book:shop", ...veh, ...(trip ? [`${WITH}${trip.id}`] : []), `staff:${d.id}`, "pay:salary"] }] : []),
    ...(s.given > 0 ? [givePlan(d, pocketId, s.from, s.given, trip)] : []),
  ];
}

/** What nearly every trip costs, in the order it is spent. */
export const TRIP_COSTS = ["Shop expenses / Stock purchase", "Vehicle / Diesel & fuel", "Vehicle / Toll", "Vehicle / Driver daily allowance", "Vehicle / Loading & unloading", "Vehicle / Repair & service", "Other Expense"] as const;
/** S122: `accountId` on a row: someone else paid that one (the owner, from his bank). `staffId`: whose daily money it is, when not the driver's. */
export interface CostRow { category: string; categoryId: string; amount: number; note: string; accountId?: string; staffId?: string }
export function costPlans(rows: readonly CostRow[], accountId: string, trip: TripRef, driverId: string, pocketId = accountId): Planned[] {
  return rows.filter((r) => r.amount > 0).map((r) => {
    const wage = r.category === "Vehicle / Driver daily allowance"; const who = r.staffId ?? driverId; const from = r.accountId || accountId;
    // What the owner paid himself is not on the driver's own page.
    const staff = wage ? who : from === pocketId ? driverId : "";
    return { type: "expense", amount: r.amount, accountId: from, categoryId: r.categoryId, note: r.note.trim(), tags: ["book:shop", ...(trip.vehicleId ? [`veh:${trip.vehicleId}`] : []), ...(trip.customerId ? [`cust:${trip.customerId}`] : []), `trip:${trip.id}`, ...(staff ? [`staff:${staff}`] : []), ...(wage && staff ? ["pay:bhatta"] : [])] };
  });
}

/**
 * Trip money given before pockets existed was written as udhaar to the
 * driver, and counted as spent. Where nothing of it was settled yet, each
 * entry becomes a transfer into the pocket; otherwise what is still open
 * goes in as one entry. Either way his old udhaar ends at zero.
 */
export function movePlans(entries: readonly WEntry[], driver: { id: string; name: string }, pocketId: string, pendingPaise: number, o: { now: string; today: string; newId: () => string }): { items: PushItem[]; plan: Planned | null } {
  const theirs = entries.filter((e) => e.borrowLendId === driver.id); const given = theirs.filter((e) => e.type === "lend" && e.accountId);
  if (pendingPaise <= 0) return { items: [], plan: null };
  if (given.length === theirs.length && given.reduce((s, e) => s + Math.round(Number(e.amount)), 0) === pendingPaise) {
    return { plan: null, items: given.flatMap((e) => editItems(e, { type: "transfer", amount: Math.round(Number(e.amount)), accountId: e.accountId ?? undefined, counterAccountId: pocketId, note: e.note ?? "", day: dayOf(e.occurredAt), tags: tagsOf(e.tags).filter((t) => !/^(veh|cust|con):/.test(t)) }, { id: o.newId(), now: o.now, today: o.today, oldDay: dayOf(e.occurredAt) })) };
  }
  return { items: [], plan: { type: "lend_repayment", amount: pendingPaise, accountId: pocketId, borrowLendId: driver.id, note: `Moved to trip cash - ${driver.name}`, tags: ["book:shop", `staff:${driver.id}`] } };
}
