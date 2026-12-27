/**
 * AQVIK on the web (S115): a customer's entries, bills and trips put in the
 * shape the shared hisaab takes (./core/account.ts), and what stops the
 * hisaab from being right: money of theirs that was written as an ordinary
 * sale, a bill whose udhaar was never written, finished trips not yet
 * billed. Pure; tested in customerBook.test.ts.
 */
import type { AccountBill, AccountInput, AccountTrip } from "./core/account.ts";
import { khataOf, tripsOnKhata, type KhataRow } from "./core/supplyHelp.ts";
import { linePaise, loadOf, type Bill, type BillLine } from "./billPrint.ts";
import { tagsOf, tagValue } from "./books.ts";
import type { OEntry } from "./overview.ts";
import { rupeesToPaise } from "./profiles.ts";
import { dayOf } from "./report.ts";
import { editItems, type PushItem, type WEntry } from "./writes.ts";

export type BookBill = Omit<Bill, "lines"> & { id: string; customerId?: string; lines: Array<BillLine & { tripId?: string; khata?: string }> };
export interface BookTrip { id: string; number: string; date: string; vehicleId: string; customerId: string; from: string; to: string; material: string; quantity: string; unit: string; rate: string; freight: string; status: string; rst: string; challan: string; hired?: string; extra?: Record<string, string> }

const billOf = (b: BookBill): AccountBill => ({ id: b.id, number: b.number ?? "", date: b.date ?? "", live: b.status !== "cancelled", tripIds: b.lines.map((l) => l.tripId ?? "").filter(Boolean), khataTrips: b.lines.filter((l) => khataOf(l) > 0).map((l) => l.tripId ?? "").filter(Boolean), loads: b.lines.map((l) => loadOf(l, b.date)).sort((x, y) => x.date.localeCompare(y.date)) });
const tripOf = (t: BookTrip, truck: (id: string) => string): AccountTrip => ({ id: t.id, number: t.number, load: { date: t.date, vehicle: t.vehicleId ? truck(t.vehicleId) : t.hired ?? "", rst: t.rst, challan: t.challan, place: [t.from, t.to].filter(Boolean).join(" - "), material: t.material, quantity: t.quantity, unit: t.quantity ? t.unit : "", rate: t.rate, gross: "", tare: "", extra: t.extra ?? {}, amountPaise: rupeesToPaise(t.freight) ?? 0 } });

export function accountInput(o: { customerId: string; duePaise: number; entries: readonly OEntry[]; bills: readonly BookBill[]; trips: readonly BookTrip[]; account: (id: string) => string; truck: (id: string) => string }): AccountInput {
  return {
    customerId: o.customerId, duePaise: o.duePaise, bills: o.bills.filter((b) => b.customerId === o.customerId).map(billOf), trips: o.trips.filter((t) => t.customerId === o.customerId).map((t) => tripOf(t, o.truck)),
    entries: o.entries.filter((e) => e.borrowLendId === o.customerId || tagsOf(e.tags).includes(`cust:${o.customerId}`)).map((e) => ({ id: e.id, type: e.type, amount: Number(e.amount) || 0, moved: Boolean(e.accountId), party: e.borrowLendId ?? "", tags: tagsOf(e.tags), note: e.note ?? "", day: dayOf(e.occurredAt), at: e.occurredAt, mode: e.accountId ? o.account(e.accountId) : "" })),
  };
}

export const khataRows = (entries: readonly OEntry[]): KhataRow[] => entries.map((e) => ({ type: e.type, amount: Number(e.amount) || 0, moved: Boolean(e.accountId), party: e.borrowLendId ?? "", tags: tagsOf(e.tags) }));
/** What of an issued bill never reached the khata: the bill's own part when it has no entry, and any of its trips that has none. */
export const billMissing = (b: BookBill, on: ReadonlyMap<string, number>, written: boolean): number => b.lines.reduce((s, l) => s + (written ? 0 : Math.max(0, linePaise(l) - khataOf(l))) + (khataOf(l) > 0 && !on.has(l.tripId ?? "") ? khataOf(l) : 0), 0);

export interface Loose { /** Money from them written as a sale, while the work it was for is on their udhaar. */ sales: OEntry[]; /** Issued bills with no udhaar in the khata. */ bills: BookBill[]; /** Finished trips whose freight is nowhere yet. */ trips: BookTrip[] }
export function looseEnds(customerId: string, entries: readonly OEntry[], bills: readonly BookBill[], trips: readonly BookTrip[], known: (day: string) => boolean): Loose {
  const live = bills.filter((b) => b.customerId === customerId && b.status !== "cancelled"); const billed = new Set(live.flatMap((b) => b.lines.map((l) => l.tripId ?? "")).filter(Boolean));
  const onUdhaar = new Set(entries.filter((e) => e.type === "lend" && !e.accountId).map((e) => tagValue(e.tags, "trip:") ?? "").filter(Boolean));
  const paid = new Set(entries.filter((e) => e.type === "income").map((e) => tagValue(e.tags, "trip:") ?? "").filter(Boolean));
  const on = tripsOnKhata(khataRows(entries), customerId);
  const written = new Set(entries.map((e) => tagValue(e.tags, "sbill:") ?? "").filter(Boolean));
  return {
    sales: entries.filter((e) => {
      if (e.type !== "income" || !tagsOf(e.tags).includes(`cust:${customerId}`)) return false;
      const trip = tagValue(e.tags, "trip:");
      // A trip paid on the spot is a cash sale and is right as it is.
      return trip ? billed.has(trip) || onUdhaar.has(trip) : !tagsOf(e.tags).some((t) => /^(bkg|job|crop|site|inv|work|pur|patti|fee|dairy|girvi):/.test(t));
    }),
    bills: live.filter((b) => billMissing(b, on, written.has(b.id)) > 0 && known([b.date ?? "", ...b.lines.filter((l) => khataOf(l) > 0).map((l) => l.date ?? "")].filter(Boolean).sort()[0] ?? "")),
    trips: trips.filter((t) => t.customerId === customerId && (rupeesToPaise(t.freight) ?? 0) > 0 && !billed.has(t.id) && !onUdhaar.has(t.id) && !paid.has(t.id) && known(t.date)),
  };
}

/** Money in turned into a payment by this customer: it leaves the sales and comes off their due. The truck stays on it; the trip does not, or its freight would be earned twice. */
export function asPayment(e: WEntry, customerId: string, o: { id: string; now: string; today: string }, patch: { amount?: number; accountId?: string; note?: string; day?: string } = {}): PushItem[] {
  const day = dayOf(e.occurredAt);
  const tags = [...tagsOf(e.tags).filter((t) => !/^(cust|trip|con|mon):/.test(t)), `cust:${customerId}`];
  return editItems(e, { type: "lend_repayment", amount: patch.amount ?? Math.round(Number(e.amount)), accountId: patch.accountId ?? e.accountId ?? undefined, borrowLendId: customerId, note: patch.note ?? e.note ?? "", day: patch.day ?? day, tags }, { ...o, oldDay: day });
}
