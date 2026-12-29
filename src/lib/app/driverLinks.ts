/**
 * AQVIK on the web (S146): a driver who writes his own expenses on his phone,
 * and the owner who says "right" or "wrong". The same rules as the app's
 * (features/drivers/driverLinks.ts): what a "right" writes, with ids made
 * from the driver's entry and its rev. So an entry said right on the phone
 * and here, or pressed twice, is in the books once.
 *
 * Pure; tested in driverLinks.test.ts against the app's own ids and tags.
 */
import { tagsOf } from "./books.ts";
import { categoryId, categoryName } from "./categories.ts";
import { costPlans, givePlan, settlePlans, type TripCash, type TripRef } from "./driverCash.ts";
import type { Planned, WEntry } from "./writes.ts";
import { uuid5 } from "./writes.ts";

export const SPENT_KINDS = ["diesel", "toll", "food", "repair", "tyre", "loading", "challan", "other"] as const;
export type DriverKind = (typeof SPENT_KINDS)[number] | "advance" | "freight" | "returned" | "udhaar";
export interface DriverEntry {
  id: string; kind: DriverKind; amountPaise: number; day: string; tripId: string; note: string; km: number | null; ml: number | null; party: string; item: string; qty: string;
  status: "sent" | "wrong" | "confirmed" | "cancelled"; reason: string; rev: number; hasPhoto: boolean; eventIds: string[]; updatedAt: string; history: Array<{ by: string; amountPaise?: number }>;
}
export interface DriverLink { id: string; profileId: string; staffId: string; driverName: string; ownerLabel: string; status: "invited" | "active" | "ended"; codeExpiresAt: string | null; joinedAt: string | null; lastSeenAt: string | null; waiting: number; disputed: number }
export interface Share { nowPaise: number; trips: Array<{ id: string; number: string; from: string; to: string; date: string; vehicle: string; open: boolean }> }
export interface Settlement { tripId: string; tripNumber: string; route: string; figures: TripCash; status: "proposed" | "agreed" | "disputed" | "open"; reason: string; rev?: number; updatedAt: string }
export interface LinkBook { link: DriverLink; share: Share; sharedAt: string | null; entries: DriverEntry[]; settlements: Settlement[] }

export const isSpent = (k: DriverKind): boolean => (SPENT_KINDS as readonly string[]).includes(k);
export const asksAccount = (k: DriverKind): boolean => k === "advance" || k === "returned";
export const litres = (ml: number): string => (ml / 1000).toFixed(3).replace(/\.?0+$/, "");

const CATEGORY: Readonly<Record<(typeof SPENT_KINDS)[number], string>> = {
  diesel: "Vehicle / Diesel & fuel", toll: "Vehicle / Toll", food: "Vehicle / Driver daily allowance", repair: "Vehicle / Repair & service",
  tyre: "Vehicle / Tyres", loading: "Vehicle / Loading & unloading", challan: "Vehicle / Permit & challan", other: "Other Expense",
};
export interface Books { driver: { id: string; name: string }; pocketId: string; trip: TripRef | null; vehicleId: string; /** Of the trip: on udhaar, and in no entry yet. */ duePaise: number; leftPaise: number; accountId: string; customerId: string }

/** The customer's money for a trip: what is on udhaar comes down first, freight in no entry yet becomes the trip's income. */
export function gotPlans(trip: TripRef, amount: number, duePaise: number, leftPaise: number, accountId: string): Planned[] {
  const fresh = Math.min(leftPaise, Math.max(0, amount - duePaise)); const khata = amount - fresh;
  return [
    ...(khata > 0 && trip.customerId ? [{ type: "lend_repayment", amount: khata, accountId, borrowLendId: trip.customerId, note: `Payment for ${trip.number}`, tags: ["book:shop", `cust:${trip.customerId}`, `with:${trip.id}`] }] : []),
    ...(fresh > 0 ? [{ type: "income", amount: fresh, accountId, categoryId: categoryId("income", "Trips / Freight"), note: `Freight ${trip.number}`, tags: ["book:shop", ...(trip.vehicleId ? [`veh:${trip.vehicleId}`] : []), ...(trip.customerId ? [`cust:${trip.customerId}`] : []), `trip:${trip.id}`] }] : []),
  ];
}

/** The entries one "right" writes. */
export function plansFor(e: DriverEntry, b: Books): Planned[] {
  const about = [e.note || (e.kind === "diesel" && (e.ml || e.km) ? "Diesel" : ""), e.ml ? `${litres(e.ml)} L` : "", e.km ? `${e.km.toLocaleString("en-IN")} km` : ""].filter(Boolean).join(" · ");
  const loose = ["book:shop", ...(b.vehicleId ? [`veh:${b.vehicleId}`] : []), `staff:${b.driver.id}`];
  if (e.kind === "advance") return [givePlan(b.driver, b.pocketId, b.accountId, e.amountPaise, b.trip)];
  if (e.kind === "returned") return settlePlans(b.driver, b.pocketId, { returned: e.amountPaise, to: b.accountId, salary: 0, bhatta: 0, given: 0, from: "", vehicleId: "" }, b.trip);
  if (e.kind === "udhaar") {
    const truck = b.trip?.vehicleId || b.vehicleId;
    return [{ type: "lend", amount: e.amountPaise, borrowLendId: b.customerId, note: [`Udhaar${b.trip ? ` ${b.trip.number}` : ""}`, [e.item, e.qty].filter(Boolean).join(" "), e.note].filter(Boolean).join(" · "),
      tags: ["book:shop", ...(truck ? [`veh:${truck}`] : []), `cust:${b.customerId}`, ...(b.trip ? [`trip:${b.trip.id}`] : [])] }];
  }
  if (e.kind === "freight") {
    // Paid by somebody other than the trip's own customer: it comes off that person's khata.
    if (b.customerId && b.customerId !== b.trip?.customerId) return [{ type: "lend_repayment", amount: e.amountPaise, accountId: b.pocketId, borrowLendId: b.customerId, note: b.trip ? `Payment for ${b.trip.number}` : about || "Payment", tags: ["book:shop", `cust:${b.customerId}`, ...(b.trip ? [`with:${b.trip.id}`] : [])] }];
    if (b.trip) return b.trip.customerId ? gotPlans(b.trip, e.amountPaise, b.duePaise, b.leftPaise, b.pocketId) : gotPlans(b.trip, e.amountPaise, 0, e.amountPaise, b.pocketId);
    return [{ type: "income", amount: e.amountPaise, accountId: b.pocketId, categoryId: categoryId("income", "Trips / Freight"), note: about || "Freight", tags: loose }];
  }
  const category = CATEGORY[e.kind];
  return b.trip ? costPlans([{ category, categoryId: categoryId("expense", category), amount: e.amountPaise, note: about, ...(e.kind === "food" ? { staffId: b.driver.id } : {}) }], b.pocketId, b.trip, b.driver.id)
    : [{ type: "expense", amount: e.amountPaise, accountId: b.pocketId, categoryId: categoryId("expense", category), note: about, tags: [...loose, ...(e.kind === "food" ? ["pay:bhatta"] : [])] }];
}

const SPACE = "4f0c8f56-2a55-4d0a-9c39-6d1f0e145145"; const EACH = 3;
export const eventId = (entryId: string, rev: number, n: number): Promise<string> => uuid5(`${entryId}|${rev}|${n}`, SPACE);
/** Every id that may have been written for an entry up to a rev. */
export const idsUpTo = (entryId: string, rev: number): Promise<string[]> => Promise.all(Array.from({ length: Math.max(0, rev) * EACH }, (_, i) => eventId(entryId, Math.floor(i / EACH) + 1, i % EACH)));
/** What must not be in the books: written for an answer that no longer stands. */
export async function strayIds(e: Pick<DriverEntry, "id" | "rev" | "status" | "eventIds">): Promise<string[]> {
  if (e.status === "confirmed") { const keep = new Set(e.eventIds); return (await idsUpTo(e.id, e.rev)).filter((x) => !keep.has(x)); }
  return idsUpTo(e.id, e.status === "sent" ? e.rev - 1 : e.rev);
}

const DAY_MS = 86_400_000;
/** The same money, near the same day, on the same trip, truck or driver: likely written by the owner already. `skip`: what his other entries wrote. */
export function alreadyThere(e: DriverEntry, rows: readonly WEntry[], of: { tripId: string; vehicleId: string; staffId: string }, skip: ReadonlySet<string>): WEntry | null {
  const at = Date.parse(`${e.day}T12:00:00`); const near = (r: WEntry) => Math.abs(Date.parse(r.occurredAt) - at) <= 2.5 * DAY_MS;
  if (e.kind === "udhaar") return rows.find((r) => !skip.has(r.id) && r.type === "lend" && (of.tripId ? tagsOf(r.tags).includes(`trip:${of.tripId}`) : e.amountPaise > 0 && Number(r.amount) === e.amountPaise && near(r))) ?? null;
  const tags = [of.tripId && `trip:${of.tripId}`, of.tripId && `with:${of.tripId}`, of.vehicleId && `veh:${of.vehicleId}`, of.staffId && `staff:${of.staffId}`].filter(Boolean);
  const types = asksAccount(e.kind) ? ["transfer", "lend", "lend_repayment"] : e.kind === "freight" ? ["income", "lend_repayment"] : ["expense"];
  const same = (r: WEntry) => { if (types[0] !== "expense") return true; const c = categoryName(r.categoryId); return c === null || c === "Other Expense" || c === CATEGORY[e.kind as (typeof SPENT_KINDS)[number]] || (e.kind === "diesel" && /diesel|fuel|petrol/i.test(c)); };
  return rows.find((r) => !skip.has(r.id) && Number(r.amount) === e.amountPaise && types.includes(r.type) && same(r) && near(r) && tagsOf(r.tags).some((t) => tags.includes(t))) ?? null;
}

export interface TripLike { id: string; number: string; from: string; to: string; date: string; vehicleId: string; customerId: string; driverId: string; status: string }
/** Trips as the file has them, read safely. */
export function tripsIn(file: unknown): TripLike[] {
  const list = (file as { trips?: unknown } | null)?.trips; const s = (v: unknown) => (typeof v === "string" ? v : "");
  return (Array.isArray(list) ? list : []).filter((t): t is Record<string, unknown> => Boolean(t) && typeof t === "object" && s((t as Record<string, unknown>).id) !== "").map((t) => ({ id: s(t.id), number: s(t.number), from: s(t.from), to: s(t.to), date: s(t.date), vehicleId: s(t.vehicleId), customerId: s(t.customerId), driverId: s(t.driverId), status: s(t.status) || "closed" }));
}
/** What the driver may see: his trips and the money with him. Never the freight, the customer or the profit. */
export function shareOf(trips: readonly TripLike[], staffId: string, nowPaise: number): Share {
  const his = trips.filter((t) => t.driverId === staffId).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return { nowPaise, trips: [...his.filter((t) => t.status === "open").slice(0, 30), ...his.filter((t) => t.status !== "open").slice(0, 10)].map((t) => ({ id: t.id, number: t.number, from: t.from, to: t.to, date: t.date, vehicle: t.vehicleId, open: t.status === "open" })) };
}
export const changedSince = (a: TripCash, b: TripCash): boolean => a.givenPaise !== b.givenPaise || a.freightPaise !== b.freightPaise || a.spentPaise !== b.spentPaise || a.keptPaise !== b.keptPaise || a.returnedPaise !== b.returnedPaise;
export const spaced = (code: string): string => { const d = code.replace(/\D/g, "").slice(0, 10); return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d; };
/** A link belongs to one business; the two names of the first business are the same one. */
export const sameBusiness = (linkProfile: string, profileId: string): boolean => linkProfile === profileId || (["legacy", "business"].includes(linkProfile) && ["legacy", "business"].includes(profileId));

/* ---------------- the driver's own page (S148) ---------------- */

export const CAME_KINDS = ["advance", "freight"] as const;
const signed = (e: Pick<DriverEntry, "kind" | "amountPaise">): number => (e.kind === "udhaar" ? 0 : e.kind === "advance" || e.kind === "freight" ? e.amountPaise : -e.amountPaise);
/** What is with the driver: the owner's figure, and what that figure does not hold yet. The app's withHim, without a queue. */
export function withHim(book: Pick<LinkBook, "share" | "sharedAt" | "entries">): { nowPaise: number; unchecked: number } {
  const open = book.entries.filter((e) => e.kind !== "udhaar" && (e.status === "sent" || e.status === "wrong" || (e.status === "confirmed" && (book.sharedAt === null || e.updatedAt > book.sharedAt))));
  return { nowPaise: (book.share.nowPaise || 0) + open.reduce((s, e) => s + signed(e), 0), unchecked: open.length };
}
/** Where the driver opens his page. The code is after the #, so it is never sent to a server or kept in its logs. */
export const driverUrl = (code: string): string => `https://aqvik.com/driver#${code.replace(/\D/g, "").slice(0, 10)}`;
/**
 * "Open in the app" on an Android phone. The app takes aqvik://driver/CODE; a phone without it comes back here with
 * ?app=no and the code still filled in. No package is named, so the staging app opens too.
 */
export const appUrl = (code: string, origin: string): string => `intent://driver/${code}#Intent;scheme=aqvik;S.browser_fallback_url=${encodeURIComponent(`${origin}/driver?app=no#${code}`)};end`;
export const codeFrom = (text: string): string => text.replace(/\D/g, "").slice(0, 10);

export interface DriverForm { amount: string; litre: string; km: string; party: string; item: string; qty: string; note: string; day: string; tripId: string }
export interface DriverInput { kind: DriverKind; amountPaise: number; day: string; tripId: string; note: string; km: number | null; ml: number | null; party: string; item: string; qty: string }
export const hasKm = (kind: DriverKind): boolean => kind === "diesel" || kind === "tyre" || kind === "repair";
/** What he typed, as the server takes it, or what is missing. The same rules as the app's DriverEntryScreen. */
export function driverInput(kind: DriverKind, f: DriverForm, amountPaise: number | null, hasTrips: boolean): DriverInput | "party" | "qty" | "amount" | "trip" | "note" | "litre" | "km" {
  const goods = kind === "udhaar"; const plain = (x: string) => x.replace(/[,\s]/g, "");
  if (goods && f.party.trim().length < 2) return "party";
  if (goods && !f.qty.trim() && !amountPaise) return "qty";
  if (!amountPaise && !(goods && f.amount.trim() === "")) return "amount";
  const l = plain(f.litre); const k = plain(f.km);
  if (kind === "diesel" && l && (!/^\d{1,5}(\.\d{1,3})?$/.test(l) || Number(l) <= 0)) return "litre";
  if (hasKm(kind) && k && (!/^\d{1,8}$/.test(k) || Number(k) <= 0)) return "km";
  if (kind === "freight" && !f.tripId && hasTrips) return "trip";
  if (kind === "other" && !f.note.trim()) return "note";
  return { kind, amountPaise: amountPaise ?? 0, day: f.day, tripId: f.tripId, note: f.note.trim(), km: hasKm(kind) && k ? Number(k) : null, ml: kind === "diesel" && l ? Math.round(Number(l) * 1000) : null, party: goods || kind === "freight" ? f.party.trim() : "", item: goods ? f.item.trim() : "", qty: goods ? f.qty.trim() : "" };
}
