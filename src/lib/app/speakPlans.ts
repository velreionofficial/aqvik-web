/**
 * S129: what a confirmed line of a spoken or typed hisaab becomes on the
 * website. Nothing new is invented: a spoken trip is the trip form's own
 * input, its costs and the customer's money are the trip page's own plans,
 * and a driver's advance, salary and allowance are the staff page's. So a
 * trip that was spoken and one that was typed are the same on every page,
 * on the phone and here. Pure; tested in speakPlans.test.ts.
 */
import { toPayWith } from "./saved.ts";
import type { TripInput } from "./business.ts";
import { categoryId } from "./categories.ts";
import type { StaffAction } from "./core/staff.ts";
import type { FleetLine, NewTrip, StaffPay } from "./core/fleetSpeak.ts";
import type { SpeakAction, SpeakPackOptions } from "./core/speak.ts";
import { costPlans, givePlan, type TripRef } from "./driverCash.ts";
import { staffEvent, type Planned } from "./writes.ts";

/** The trip a line belongs to, and what its customer still has to pay. */
export interface LineTrip extends TripRef { driverId: string; duePaise: number; leftPaise: number }
export interface SpeakAccount { id: string; type?: string; driverId?: string }

/** Cash said: the cash account. UPI said: the wallet, else the bank. A business with one account uses it. */
export function accountFor(accounts: readonly SpeakAccount[], way: "cash" | "upi"): string {
  const own = toPayWith(accounts.filter((a) => !a.driverId));
  if (own.length === 1) return own[0]?.id ?? "";
  return (way === "cash" ? own.find((a) => a.type === "cash") : own.find((a) => a.type === "upi_wallet") ?? own.find((a) => a.type === "bank"))?.id ?? "";
}

/** The trip form's input for a spoken trip. Freight never said is a trip whose freight is still to write. */
export function tripInputOf(line: NewTrip & { day: string }, accountId: string): TripInput {
  const has = line.amountPaise > 0;
  return {
    date: line.day, vehicleId: line.vehicleId, customerId: line.party?.id ?? "", customerName: line.party?.name ?? "", from: line.from, to: line.to,
    material: line.material, quantity: line.quantity, unit: line.unit || "ton", rate: "", freight: has ? String(line.amountPaise / 100) : "",
    freightMode: has ? line.mode : "later", accountId: has && line.mode === "received" ? accountId : "", rst: "", challan: "", driverId: line.driverId, advance: "", khalasiId: "", endDate: "",
  };
}

type MoneyLine = Exclude<FleetLine, NewTrip | StaffPay> & { category?: string };
/** A cost, the customer's payment, or freight in hand. `pocketId`: the driver's pocket when he paid. */
export function fleetPlans(line: MoneyLine, trip: LineTrip | null, accountId: string, pocketId: string): Planned[] {
  const vehicleId = trip?.vehicleId || line.vehicleId;
  const base = ["book:shop", ...(vehicleId ? [`veh:${vehicleId}`] : [])];
  if (line.kind === "cost") {
    const from = line.paidBy === "driver" ? pocketId : accountId; const id = categoryId("expense", line.category);
    if (trip) return costPlans([{ category: line.category, categoryId: id, amount: line.amountPaise, note: line.note, accountId: from }], from, { ...trip, vehicleId }, line.driverId || trip.driverId, pocketId || "-");
    return [{ type: "expense", amount: line.amountPaise, accountId: from, categoryId: id, note: line.note, tags: [...base, ...(line.paidBy === "driver" && line.driverId ? [`staff:${line.driverId}`] : [])] }];
  }
  if (line.kind === "got") {
    // Somebody else's money is never written against this trip.
    const mine = trip && (!trip.customerId || trip.customerId === line.party.id) ? trip : null;
    const fresh = mine ? Math.min(mine.leftPaise, Math.max(0, line.amountPaise - mine.duePaise)) : 0; const khata = line.amountPaise - fresh;
    return [
      ...(khata > 0 ? [{ type: "lend_repayment", amount: khata, accountId, borrowLendId: line.party.id, note: mine ? `Payment for ${mine.number}` : line.note, tags: ["book:shop", `cust:${line.party.id}`, ...(mine ? [`with:${mine.id}`] : [])] }] : []),
      ...(fresh > 0 && mine ? [{ type: "income", amount: fresh, accountId, categoryId: categoryId("income", "Trips / Freight"), note: `Freight ${mine.number}`, tags: [...base, `cust:${line.party.id}`, `trip:${mine.id}`] }] : []),
    ];
  }
  return [{ type: "income", amount: line.amountPaise, accountId, categoryId: categoryId("income", line.category ?? "Trips / Freight"), note: line.note, tags: [...base, ...(trip ? [`trip:${trip.id}`] : [])] }];
}

/** Money to or from a driver or a worker. With a trip and his pocket open, an advance is trip money in his hand. */
export function staffPlans(line: StaffPay, staff: { id: string; name: string; role?: string }, trip: LineTrip | null, accountId: string, pocketId: string, words: Record<StaffAction, string>): Planned[] {
  const vehicleId = trip?.vehicleId || line.vehicleId;
  if (line.action === "advance" && trip && pocketId && staff.role === "driver") return [givePlan(staff, pocketId, accountId, line.amountPaise, trip)];
  const plan = staffEvent(line.action, staff, line.amountPaise, accountId, line.note, words, vehicleId);
  return [trip && (line.action === "advance" || line.action === "bhatta") ? { ...plan, tags: [...plan.tags, `trip:${trip.id}`] } : plan];
}

/** A shop's own words: a sale, an expense, udhaar given and taken back, a supplier paid or owed. Null when it needs an account and there is none. */
export function plainPlan(a: SpeakAction & { category?: string }, accountId: string, options: SpeakPackOptions): Planned | null {
  const shop = ["book:shop"]; const who = a.party?.id ?? "";
  switch (a.kind) {
    case "sale": return accountId ? { type: "income", amount: a.amountPaise, accountId, categoryId: categoryId("income", a.category ?? options.saleCategories?.[a.way] ?? (a.way === "cash" ? "Shop / Counter sales" : "Shop / UPI sales")), note: a.note, tags: shop } : null;
    case "expense": return accountId ? { type: "expense", amount: a.amountPaise, accountId, categoryId: categoryId("expense", a.category ?? a.expenseCategory ?? options.defaultExpense ?? "Shop expenses"), note: a.note, tags: shop } : null;
    case "udhaarGiven": return { type: "lend", amount: a.amountPaise, borrowLendId: who, note: a.note, tags: [...shop, `cust:${who}`] };
    case "udhaarBack": return accountId ? { type: "lend_repayment", amount: a.amountPaise, accountId, borrowLendId: who, note: a.note, tags: [...shop, `cust:${who}`] } : null;
    case "supplierPaid": return accountId ? { type: "borrow_repayment", amount: a.amountPaise, accountId, borrowLendId: who, note: a.note, tags: shop } : null;
    case "supplierCredit": return { type: "borrow", amount: a.amountPaise, borrowLendId: who, note: a.note, tags: shop };
    default: return null;
  }
}
