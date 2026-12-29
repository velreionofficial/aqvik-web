/**
 * AQVIK on the web - making a trip or a supply bill exactly as the app does
 * (S45): the same record shape in the profile's file, and the same money
 * entries with the same tags, so the phone treats them as its own. Pure.
 */
import { categoryId } from "./categories.ts";
import { HIRE_TAG, hireAfter, ownPart, type Hire } from "./core/supplyHelp.ts";
import { PROFILE_TAG_PREFIX, SHOP_TAG, isLegacy, type Profile } from "./profiles.ts";
import { rupeesToPaise } from "./profiles.ts";

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const tripNumber = (seq: number) => `T-${String(Math.max(1, seq)).padStart(4, "0")}`;
export function financialYear(isoDate: string): string {
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  const start = month >= 4 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}
export const supplyBillNumber = (isoDate: string, seq: number) => `SB/${financialYear(isoDate)}/${String(Math.max(1, seq)).padStart(4, "0")}`;

/** The business tags of an entry, plus the profile's own for a second business. */
export function businessTags(profile: Profile, extra: string[]): string[] {
  const tags = [SHOP_TAG, ...extra];
  return isLegacy(profile) ? tags : [...tags, `${PROFILE_TAG_PREFIX}${profile.id}`];
}

export interface PlannedEntry { type: "income" | "expense" | "lend" | "lend_repayment" | "transfer"; amount: number; accountId?: string; counterAccountId?: string; categoryId?: string; borrowLendId?: string; note: string; tags: string[] }

export interface TripInput {
  date: string; vehicleId: string; customerId: string; customerName: string;
  from: string; to: string; material: string; quantity: string; unit: string; rate: string;
  freight: string; freightMode: "received" | "part" | "credit" | "later"; /** S116: what was given now, when the rest stays on udhaar. */ got?: string; /** S154: of what was received, how much the driver got; the rest came to `accountId`. */ hisPart?: string; accountId: string; rst: string; challan: string;
  /** S47: the driver (a staff khata party) and the cash advance handed to them for the trip. */
  driverId: string; advance: string; khalasiId?: string;
  /** S122: the day it was finished, for a trip written after it was over. */
  endDate?: string;
  /** S117: the account the driver's money was taken from, and the driver's own pocket it goes into. */
  advanceFrom?: string; pocketId?: string;
  /** S125: run on somebody else's truck. "hire": the customer pays me and I pay its owner. "commission": the freight is the owner's, mine is the commission (then `freight` is the commission). */
  hired?: boolean; deal?: "hire" | "commission"; hireVehicle?: string; hireOwner?: string; hireAmount?: string; hireNow?: string; hireFrom?: string; fullFreight?: string;
  /** S113: lines of the person's own ("Gate pass" -> "88"), kept where the app keeps a customer's own columns. */
  extra?: Record<string, string>;
}

export type TripProblem = "dates" | "route" | "freight" | "creditNeedsCustomer" | "got" | "his" | "account" | "advance" | "advanceNeedsDriver" | "hireVehicle" | "hireAmount" | "hireNow" | null;

export function tripProblem(t: TripInput): TripProblem {
  if (!t.from.trim() || !t.to.trim()) return "route";
  if (t.endDate && t.endDate < t.date) return "dates";
  if (t.hired) {
    if (!(t.hireVehicle ?? "").trim()) return "hireVehicle";
    const p = (v?: string) => ((v ?? "").trim() === "" ? 0 : rupeesToPaise(v ?? "") ?? -1);
    if (t.deal !== "commission" && p(t.hireAmount) < 0) return "hireAmount";
    if (t.deal !== "commission" && (p(t.hireNow) < 0 || p(t.hireNow) > p(t.hireAmount))) return "hireNow";
    if (t.deal !== "commission" && p(t.hireNow) > 0 && !t.hireFrom) return "account";
  }
  const freight = t.freight.trim() === "" ? 0 : rupeesToPaise(t.freight);
  if (freight === null || (t.freightMode !== "later" && freight <= 0)) return "freight";
  if ((t.freightMode === "credit" || t.freightMode === "part") && !t.customerId) return "creditNeedsCustomer";
  if (t.freightMode === "part") { const got = rupeesToPaise(t.got ?? "") ?? 0; if (got <= 0 || got >= freight) return "got"; }
  const his = hisPaise(t);
  if (his !== 0) { const got = t.freightMode === "part" ? rupeesToPaise(t.got ?? "") ?? 0 : freight; if (!t.driverId) return "advanceNeedsDriver"; if (his < 0 || his >= got) return "his"; }
  const advance = t.advance.trim() === "" ? 0 : rupeesToPaise(t.advance);
  if (advance === null) return "advance";
  if (advance > 0 && !t.driverId) return "advanceNeedsDriver";
  if ((t.freightMode === "received" || t.freightMode === "part") && !t.accountId) return "account";
  if (advance > 0 && !t.advanceFrom) return "account";
  return null;
}

/** S154: the driver's part of the freight received; -1 when it cannot be read. Nothing when no freight came. */
export const hisPaise = (t: Pick<TripInput, "freightMode" | "hisPart">): number => ((t.freightMode !== "received" && t.freightMode !== "part") || (t.hisPart ?? "").trim() === "" ? 0 : rupeesToPaise(t.hisPart ?? "") ?? -1);

/** How a payment says which trip it was given with. */
export const tripPayNote = (number: string) => `Payment for ${number}`;

/** Only the lines that have a name and a value. */
export const cleanExtra = (extra: Record<string, string> | undefined): Record<string, string> => Object.fromEntries(Object.entries(extra ?? {}).map(([k, v]) => [k.trim().slice(0, 30), String(v ?? "").trim().slice(0, 60)]).filter(([k, v]) => k !== "" && v !== ""));

/** S125: the truck owner's part of a trip record. Everything of it goes when the truck is one's own. */
export function hiredPart(t: TripInput, was?: Hire | null): Record<string, unknown> {
  if (!t.hired) return {};
  const owner = (t.hireOwner ?? "").trim(); const vehicle = (t.hireVehicle ?? "").trim().toUpperCase();
  if (t.deal === "commission") return { vehicle, deal: "commission", hire: { owner, amount: "0", paid: true, paidPaise: 0 }, ...((t.fullFreight ?? "").trim() ? { fullFreight: (t.fullFreight ?? "").replace(/,/g, "").trim() } : {}) };
  return { vehicle, hire: { ...hireAfter({ ...(was ?? {}) }, was ? 0 : rupeesToPaise(t.hireNow ?? "") ?? 0, (t.hireAmount ?? "").replace(/,/g, "").trim() || "0"), owner } };
}
/** Money, or diesel and the like, given to the owner of a hired truck for one trip. */
export const hirePlan = (trip: { id: string; number: string; customerId: string }, owner: string, amount: number, accountId: string, what = ""): PlannedEntry => ({
  type: "expense", amount, accountId, categoryId: categoryId("expense", "Vehicle / Truck hire"), note: [`Truck hire ${trip.number}${owner ? ` (${owner})` : ""}`, what.trim()].filter(Boolean).join(" · "),
  tags: ["book:shop", ...(trip.customerId ? [`cust:${trip.customerId}`] : []), `trip:${trip.id}`, `${HIRE_TAG}${trip.id}`],
});

/** The trip record (as the app's tripStore writes it) and its money entries (as planTripEvents plans them). */
export function buildTrip(t: TripInput, seq: number, profile: Profile, id = newId()) {
  const trip: Record<string, unknown> = {
    id, number: tripNumber(seq), date: t.date, vehicleId: t.vehicleId, customerId: t.customerId, customerName: t.customerName,
    driverId: t.driverId, khalasiId: t.khalasiId ?? "", from: t.from.trim(), to: t.to.trim(), material: t.material.trim(), quantity: t.quantity.trim(),
    unit: t.unit.trim(), rate: t.rate.replace(/,/g, "").trim(), extra: cleanExtra(t.extra), freight: t.freight.replace(/,/g, "").trim(), status: t.endDate ? "closed" : "open", ...(t.endDate ? { endDate: t.endDate } : {}),
    ...(t.rst.trim() ? { rst: t.rst.trim() } : {}), ...(t.challan.trim() ? { challan: t.challan.trim() } : {}),
    ...hiredPart(t), createdAt: new Date().toISOString(),
  };
  const tags = businessTags(profile, [
    ...(t.vehicleId ? [`veh:${t.vehicleId}`] : []), ...(t.customerId ? [`cust:${t.customerId}`] : []), `trip:${id}`,
  ]);
  const label = `${trip.number as string} ${t.from.trim()} - ${t.to.trim()}`;
  const freight = rupeesToPaise(t.freight) ?? 0;
  const entries: PlannedEntry[] = [];
  const his = t.pocketId ? Math.max(0, hisPaise(t)) : 0;
  const hands = (amount: number) => [{ amount: amount - his, accountId: t.accountId }, { amount: his, accountId: t.pocketId ?? "" }].filter((h) => h.amount > 0);
  if (t.freightMode === "received" && freight > 0) for (const h of hands(freight)) entries.push({ type: "income", ...h, categoryId: "income-trips-freight", note: `${t.deal === "commission" && t.hired ? "Commission" : "Freight"} ${label}`, tags });
  if ((t.freightMode === "credit" || t.freightMode === "part") && freight > 0) entries.push({ type: "lend", amount: freight, borrowLendId: t.customerId, note: `${t.deal === "commission" && t.hired ? "Commission on credit" : "Freight on credit"} ${label}`, tags });
  // The whole freight is the customer's due and what they gave now comes off it. The payment carries no trip tag: the freight would be earned twice.
  if (t.freightMode === "part") for (const h of hands(rupeesToPaise(t.got ?? "") ?? 0)) entries.push({ type: "lend_repayment", ...h, borrowLendId: t.customerId, note: tripPayNote(trip.number as string), tags: businessTags(profile, [`cust:${t.customerId}`, `with:${id}`]) });
  // S117: money for the road moves into the driver's pocket. It is spent only when he spends it.
  const advance = rupeesToPaise(t.advance) ?? 0;
  if (advance > 0 && t.driverId && t.pocketId) entries.unshift({ type: "transfer", amount: advance, accountId: t.advanceFrom, counterAccountId: t.pocketId, note: `Trip money to driver ${label}`, tags: businessTags(profile, [`trip:${id}`, `staff:${t.driverId}`]) });
  const hireNow = t.hired && t.deal !== "commission" ? rupeesToPaise(t.hireNow ?? "") ?? 0 : 0;
  if (hireNow > 0 && t.hireFrom) entries.push({ ...hirePlan({ id, number: trip.number as string, customerId: t.customerId }, (t.hireOwner ?? "").trim(), hireNow, t.hireFrom), tags: businessTags(profile, [...(t.customerId ? [`cust:${t.customerId}`] : []), `trip:${id}`, `${HIRE_TAG}${id}`]) });
  return { trip, entries };
}

export interface BillLineInput { date: string; rst: string; vehicle: string; place: string; material: string; quantity: string; unit: string; rate: string; challan?: string; extra?: Record<string, string>; tripId?: string; /** An amount with no rate behind it. */ keptPaise?: number; khata?: string; /** Somebody else's truck: what its owner is to be given, in rupees as typed. */ hire?: { owner: string; amount: string } }

export interface TripRecord { id: string; /** The number of a hired truck. */ vehicle?: string; freight?: string; deal?: string;  number?: string; date?: string; customerId?: string; status?: string; vehicleId?: string; to?: string; place?: string; rst?: string; material?: string; quantity?: string; unit?: string; rate?: string; challan?: string; extra?: Record<string, string> }

/** As the app's tripsToBill: this customer's finished trips that are on no issued bill yet, oldest first. */
export function tripsToBill(trips: readonly TripRecord[], bills: ReadonlyArray<{ status?: string; lines?: Array<{ tripId?: string }> }>, customerId: string): TripRecord[] {
  const billed = new Set(bills.filter((b) => b.status === "issued").flatMap((b) => (b.lines ?? []).map((l) => l.tripId).filter(Boolean)));
  return trips.filter((t) => t.customerId === customerId && t.status === "closed" && !billed.has(t.id))
    .sort((a, b) => String(a.date ?? "").localeCompare(String(b.date ?? "")));
}

/** A finished trip as a bill line (the owner can still change the rate). */
export function lineFromTrip(t: TripRecord, vehicleNumber = "", paise = 0): BillLineInput {
  const line: BillLineInput = {
    date: t.date ?? "", rst: t.rst ?? "", vehicle: (vehicleNumber || t.vehicleId || t.vehicle || "").toUpperCase(), place: t.place || t.to || "",
    material: t.material ?? "", quantity: t.quantity ?? "", unit: t.unit || "ton", rate: t.rate ?? "", challan: t.challan ?? "", extra: { ...(t.extra ?? {}) }, tripId: t.id,
  };
  // The freight as it was agreed or written wins over quantity x rate, so the bill never asks for another figure than the khata.
  return paise > 0 && linePaise(line) !== paise ? { ...line, rate: "", keptPaise: paise } : line;
}

/** quantity x rate in paise, or null when either is not a number. */
export function linePaise(l: BillLineInput): number | null {
  const q = Number(l.quantity.replace(/,/g, ""));
  const r = Number(l.rate.replace(/,/g, ""));
  if (!Number.isFinite(q) || !Number.isFinite(r) || q <= 0 || r <= 0) return null;
  return Math.round(Math.round(q * 1000) * Math.round(r * 100) / 1000);
}

/** A load's amount: quantity x rate, else the amount it was given. */
export const amountOf = (l: BillLineInput): number => linePaise(l) ?? Math.max(0, l.keptPaise ?? 0);

export function buildBill(input: { date: string; customerId: string; customerName: string; notes: string; lines: BillLineInput[] }, seq: number, profile: Profile, id = newId()) {
  const lines = input.lines.filter((l) => amountOf(l) > 0).map((l) => ({
    id: newId(), date: l.date || input.date, material: l.material.trim(), quantity: l.quantity.trim(), unit: l.unit.trim() || "ton",
    rate: l.rate.trim(), amount: (amountOf(l) / 100).toFixed(2), extra: cleanExtra(l.extra),
    ...(l.challan?.trim() ? { challan: l.challan.trim() } : {}), ...(l.rst.trim() ? { rst: l.rst.trim() } : {}), ...(l.vehicle.trim() ? { vehicle: l.vehicle.trim().toUpperCase() } : {}), ...(l.place.trim() ? { place: l.place.trim() } : {}),
    ...(l.tripId ? { tripId: l.tripId } : {}), ...(l.khata ? { khata: l.khata } : {}),
  }));
  const total = input.lines.reduce((s, l) => s + amountOf(l), 0); const own = ownPart(input.lines.map((l) => ({ paise: amountOf(l), khata: l.khata })));
  const bill = {
    id, number: supplyBillNumber(input.date, seq), date: input.date, customerId: input.customerId, customerName: input.customerName,
    columns: [...new Set(lines.flatMap((l) => Object.keys(l.extra)))], lines, notes: input.notes.trim(), status: "issued" as const, createdAt: new Date().toISOString(),
  };
  // S125: a trip on udhaar already is not asked for again: the bill writes only what is over it, or takes off what is under.
  const entry: PlannedEntry | null = own === 0 ? null : {
    type: own > 0 ? "lend" : "lend_repayment", amount: Math.abs(own), borrowLendId: input.customerId, note: `Supply bill ${bill.number}`,
    tags: businessTags(profile, [`cust:${input.customerId}`, `sbill:${id}`]),
  };
  return { bill, entry, totalPaise: total };
}

/** The phone's own way in for entries (POST /sync/push), one batch. */
export function pushBody(entries: PlannedEntry[], newUuid: () => string) {
  const now = new Date().toISOString();
  return {
    deviceId: "aqvik-web",
    items: entries.map((e) => ({
      isDeleted: false,
      event: {
        id: newUuid(), type: e.type, amount: e.amount, ...(e.accountId ? { accountId: e.accountId } : {}), ...(e.counterAccountId ? { counterAccountId: e.counterAccountId } : {}),
        ...(e.borrowLendId ? { borrowLendId: e.borrowLendId } : {}), note: e.note.slice(0, 500), tags: e.tags.slice(0, 20),
        occurredAt: now, createdAt: now, source: "manual" as const, createdBy: "user" as const,   // the server refuses an entry that does not say who made it
      },
    })),
  };
}

/**
 * S125: before a bill is saved, its trips go on the customer's udhaar trip by
 * trip, on each trip's own day, so the truck and the trip have earned them
 * too. A trip that is there already is only marked with what it has there.
 */
export function tripDues<L extends BillLineInput & { id?: string }>(lines: readonly L[], on: ReadonlyMap<string, number>, trips: readonly TripRecord[], customerId: string, amount: (l: L) => number = amountOf): { lines: L[]; plans: Array<{ plan: PlannedEntry; day: string }> } {
  const plans: Array<{ plan: PlannedEntry; day: string }> = [];
  const next = lines.map((l) => {
    if (!l.tripId) return l;
    const has = on.get(l.tripId) ?? 0; const paise = amount(l);
    if (l.khata) return has > 0 ? { ...l, khata: String(has) } : l;
    // A row of a bill made before S125 is inside the bill's own entry and stays there.
    if (l.id || paise <= 0) return l;
    if (has > 0) return { ...l, khata: String(has) };
    const t = trips.find((x) => x.id === l.tripId);
    plans.push({ day: t?.date || l.date, plan: { type: "lend", amount: paise, borrowLendId: customerId, note: `Freight on credit ${[t?.number, t?.place || t?.to || l.place].filter(Boolean).join(" ")}`, tags: ["book:shop", ...(t?.vehicleId ? [`veh:${t.vehicleId}`] : []), `cust:${customerId}`, `trip:${l.tripId}`] } });
    return { ...l, khata: String(paise) };
  });
  return { lines: next, plans };
}
