/**
 * AQVIK on the web (S111): everything the website writes and changes, worked
 * out before anything is sent. The rules are the app's (./core is copied from
 * it); this file puts them in the shape the server takes from a phone:
 *
 * - A correction is a new entry that takes the old one's place, exactly as
 *   on the phone, so nothing is lost and every phone follows it.
 * - What must be written only once (a month's fee, a milk bill, a patti) has
 *   the same id the phone would give it, so the two can never charge twice.
 *
 * Pure; tested in writes.test.ts.
 */
import type { StaffAction } from "./core/staff.ts";
import { staffPlan } from "./core/staff.ts";
import type { OEntry } from "./overview.ts";
import { tagsOf, tagValue } from "./books.ts";
import { cleanExtra } from "./business.ts";
import { isBusiness, rupeesToPaise, tagsFor, type PackId, type Profile } from "./profiles.ts";

export type LineItems = Array<Record<string, unknown>>;
export type WEntry = OEntry & { counterAccountId?: string | null; lineItems?: LineItems | null };
export interface WEvent {
  id: string; type: string; amount: number; accountId?: string; counterAccountId?: string; borrowLendId?: string; categoryId?: string;
  note: string; tags: string[]; occurredAt: string; createdAt: string; source: "manual"; createdBy: "user"; lineItems?: LineItems;
}
export interface PushItem { isDeleted: boolean; event: WEvent; supersededByEventId?: string }

/* ---- ids ---- */
const hex = (s: string) => Uint8Array.from(s.replace(/-/g, "").match(/../g) ?? [], (h) => parseInt(h, 16));
/** RFC 4122 version 5: the same name always gives the same id, here and on the phone. */
export async function uuid5(name: string, namespace: string): Promise<string> {
  const text = new TextEncoder().encode(name); const ns = hex(namespace);
  const all = new Uint8Array(ns.length + text.length); all.set(ns); all.set(text, ns.length);
  const h = new Uint8Array(await crypto.subtle.digest("SHA-1", all)).slice(0, 16);
  h[6] = ((h[6] ?? 0) & 0x0f) | 0x50; h[8] = ((h[8] ?? 0) & 0x3f) | 0x80;
  const s = Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}
export const FEE_NAMESPACE = "6f1e2b7c-3a4d-5e8f-9a0b-1c2d3e4f5a6b";
export const DAIRY_NAMESPACE = "5b0c2f0e-6d0a-4b8e-9a54-2f3c7d1e8a60";
export const PATTI_NAMESPACE = "8a3d5c1e-7b2f-5d4a-9c6e-0f1a2b3c4d5e";
export const RENT_NAMESPACE = "b4d6f0a2-1c3e-5a57-9b8d-7e6f5a4b3c21";
export const recordId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* ---- entries ---- */
/** The app's rules tag a business entry "book:shop"; the open profile's own tag goes beside it. */
export const profileTags = (profile: Profile, tags: readonly string[]): string[] => [...new Set([...(tagsFor(profile) ?? []), ...tags.filter((t) => isBusiness(profile) || t !== "book:shop")])];

/** `day` is the day it belongs to: today's entries carry the time now, others noon. */
export const timeOf = (day: string, today: string, now: string): string => (day === today ? now : new Date(`${day}T12:00:00`).toISOString());

export interface Planned { id?: string; type: string; amount: number; accountId?: string; counterAccountId?: string; borrowLendId?: string; categoryId?: string; note: string; tags: readonly string[] }
export function newItem(p: Planned, o: { profile: Profile; id: string; at: string; now: string }): PushItem {
  return { isDeleted: false, event: {
    id: p.id ?? o.id, type: p.type, amount: p.amount, ...(p.accountId ? { accountId: p.accountId } : {}), ...(p.counterAccountId ? { counterAccountId: p.counterAccountId } : {}),
    ...(p.borrowLendId ? { borrowLendId: p.borrowLendId } : {}), ...(p.categoryId ? { categoryId: p.categoryId } : {}), note: p.note.slice(0, 500), tags: profileTags(o.profile, p.tags).slice(0, 20),
    occurredAt: o.at, createdAt: o.now, source: "manual", createdBy: "user",
  } };
}
const asEvent = (e: WEntry, now: string): WEvent => ({
  id: e.id, type: e.type, amount: Math.round(Number(e.amount) || 0), ...(e.accountId ? { accountId: e.accountId } : {}), ...(e.counterAccountId ? { counterAccountId: e.counterAccountId } : {}),
  ...(e.borrowLendId ? { borrowLendId: e.borrowLendId } : {}), ...(e.categoryId ? { categoryId: e.categoryId } : {}), note: e.note ?? "", tags: tagsOf(e.tags),
  occurredAt: e.occurredAt, createdAt: now, source: "manual", createdBy: "user", ...(e.lineItems?.length ? { lineItems: e.lineItems } : {}),
});
export const removeItem = (e: WEntry, now: string): PushItem => ({ isDeleted: true, event: asEvent(e, now) });

export interface EntryPatch { /** Only when the entry was written as the wrong kind. */ type?: string; amount: number; accountId?: string; counterAccountId?: string; borrowLendId?: string; categoryId?: string; note: string; day: string; tags?: string[] }
/** The corrected entry and the old one it replaces. What the form does not show (a truck, a trip, a crop) stays on it. */
export function editItems(old: WEntry, p: EntryPatch, o: { id: string; now: string; today: string; oldDay: string }): PushItem[] {
  const was = asEvent(old, o.now);
  const { accountId: _a, counterAccountId: _c, borrowLendId: _b, categoryId: _k, ...kept } = was;
  const moved = p.borrowLendId !== undefined && p.borrowLendId !== old.borrowLendId;
  const event: WEvent = {
    ...kept, id: o.id, type: p.type ?? old.type, amount: p.amount, ...(p.accountId ? { accountId: p.accountId } : {}), ...(p.counterAccountId ? { counterAccountId: p.counterAccountId } : {}),
    ...(p.borrowLendId ? { borrowLendId: p.borrowLendId } : {}), ...(p.categoryId ? { categoryId: p.categoryId } : {}), note: p.note.trim().slice(0, 500),
    tags: p.tags ?? (moved ? was.tags.map((t) => (t === `cust:${old.borrowLendId}` ? `cust:${p.borrowLendId}` : t)) : was.tags),
    // The same day keeps its own time, so its place among that day's entries does not change.
    occurredAt: p.day === o.oldDay ? old.occurredAt : timeOf(p.day, o.today, o.now),
  };
  return [{ isDeleted: false, event }, { isDeleted: true, event: was, supersededByEventId: o.id }];
}

const FREE = /^(prof|cust|veh|trip|crop|cost|site|bkg|staff|pay|con|mon|with):/;
const TYPES = ["income", "expense", "lend", "lend_repayment", "borrow", "borrow_repayment", "transfer"];
/**
 * Whether an entry can be changed by itself. A trip, a site or a booking adds its money up from its entries,
 * so those may; a bill, a fee, a milk bill, a purchase or a counter sale keeps its own figure and is changed there.
 */
export const canEdit = (e: WEntry): boolean => TYPES.includes(e.type) && !(e.lineItems && e.lineItems.length > 0) && tagsOf(e.tags).every((t) => t === "book:shop" || FREE.test(t)) && tagValue(e.tags, "sbill:") === null;

/* ---- staff ---- */
/** S114: `vehicleId` is the truck it was for, so the truck's account has it too. A shop worker's pay is staff salary, a driver's is driver pay. */
export function staffEvent(action: StaffAction, staff: { id: string; name: string; role?: string }, amount: number, accountId: string, note: string, words: Record<StaffAction, string>, vehicleId = ""): Planned {
  const plan = staffPlan(action);
  const category = action === "salary" ? (staff.role === "other" ? "expense-shop-expenses-staff-salary" : "expense-vehicle-driver-pay") : action === "bhatta" ? "expense-vehicle-driver-daily-allowance" : "";
  return {
    type: plan.type, amount, ...(plan.needsAccount ? { accountId } : {}), ...(plan.linked ? { borrowLendId: staff.id } : {}), ...(category ? { categoryId: category } : {}),
    note: note.trim() || `${words[action]} - ${staff.name}`, tags: ["book:shop", ...(vehicleId ? [`veh:${vehicleId}`] : []), `staff:${staff.id}`, ...(plan.payTag ? [`pay:${plan.payTag}`] : [])],
  };
}

/* ---- supply bills ---- */
export interface BillInput { id?: string; date: string; rst: string; vehicle: string; place: string; material: string; quantity: string; unit: string; rate: string; challan?: string; extra?: Record<string, string>; tripId?: string; keptPaise?: number; /** S125: what of it is on udhaar through its trip. */ khata?: string }
type Raw = Record<string, unknown>;
const text = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const money = (l: BillInput): number | null => { const q = Number(l.quantity.replace(/,/g, "")); const r = Number(l.rate.replace(/,/g, "")); return q > 0 && r > 0 ? Math.round((Math.round(q * 1000) * Math.round(r * 100)) / 1000) : null; };
/** A line's amount: quantity x rate, or the amount it was written with when it has no rate. */
export const inputPaise = (l: BillInput): number => money(l) ?? l.keptPaise ?? 0;
/** A bill's rows as the form shows them. */
export function billInputs(lines: unknown): BillInput[] {
  return (Array.isArray(lines) ? (lines as Raw[]) : []).filter((l) => l && typeof l === "object").map((l) => {
    const row: BillInput = { id: text(l.id), date: text(l.date), rst: text(l.rst), vehicle: text(l.vehicle), place: text(l.place), material: text(l.material), quantity: text(l.quantity), unit: text(l.unit) || "ton", rate: text(l.rate), challan: text(l.challan), extra: Object.fromEntries(Object.entries((l.extra && typeof l.extra === "object" ? l.extra : {}) as Raw).map(([k, v]) => [k, text(v)])), ...(text(l.tripId) ? { tripId: text(l.tripId) } : {}), ...(text(l.khata) ? { khata: text(l.khata) } : {}) };
    const own = Math.round(Number(text(l.amount).replace(/,/g, "")) * 100);
    return money(row) === null && own > 0 ? { ...row, keptPaise: own } : row;
  });
}
/** The rows back into the bill. What the phone keeps on a row (weights, the customer's own columns) stays. */
export function billLines(raw: unknown, inputs: readonly BillInput[], newId: () => string): Raw[] {
  const old = new Map((Array.isArray(raw) ? (raw as Raw[]) : []).filter((l) => l && typeof l === "object").map((l) => [text(l.id), l]));
  return inputs.filter((l) => inputPaise(l) > 0).map((l) => {
    const before = l.id ? old.get(l.id) : undefined;
    const row: Raw = { ...(before ?? {}), extra: l.extra ? cleanExtra(l.extra) : before?.extra ?? {}, id: before ? l.id : newId(), date: l.date, material: l.material.trim(), quantity: l.quantity.trim(), unit: l.unit.trim() || "ton", rate: l.rate.trim(), amount: (inputPaise(l) / 100).toFixed(2) };
    for (const [k, v] of [["rst", l.rst.trim()], ["challan", l.challan === undefined ? text(before?.challan) : l.challan.trim()], ["vehicle", l.vehicle.trim().toUpperCase()], ["place", l.place.trim()], ["tripId", l.tripId ?? ""], ["khata", l.khata ?? ""]] as const) { if (v) row[k] = v; else delete row[k]; }
    // A changed quantity no longer agrees with the slip's own weights.
    if (before && text(before.quantity) !== row.quantity) { delete row.gross; delete row.tare; }
    return row;
  });
}
/** After an edit the due moves by the difference only; a cancelled bill gives all of it back. Null when nothing moves. */
export function billAdjust(bill: { id: string; number: string; customerId: string }, was: number, now: number, cancelled = false): Planned | null {
  const delta = now - was;
  if (delta === 0) return null;
  return { type: delta > 0 ? "lend" : "lend_repayment", amount: Math.abs(delta), borrowLendId: bill.customerId, note: `Supply bill ${bill.number} ${cancelled ? "cancelled" : "edited"}`, tags: ["book:shop", `cust:${bill.customerId}`, `sbill:${bill.id}`] };
}

/* ---- files ---- */
/** One record of a list inside a file changed, the rest of the file as it was. `key` empty: the file is the list. */
export function withRecord(file: unknown, key: string, id: string, change: (r: Raw) => Raw | null, idKey = "id"): unknown {
  const list = key ? (file as Raw | null)?.[key] : file;
  const next = (Array.isArray(list) ? (list as Raw[]) : []).flatMap((r) => { if (!r || typeof r !== "object" || r[idKey] !== id) return [r]; const c = change(r); return c ? [c] : []; });
  return key ? { ...((file && typeof file === "object" ? file : {}) as Raw), [key]: next } : next;
}

/** A business added to the person's list, as the app's addProfile does: the first takes the "business" place, a removed one comes back. */
export function withBusiness(file: unknown, packId: PackId, name: string): { next: unknown; result: string } {
  const f = (file && typeof file === "object" ? file : {}) as { profiles?: unknown; activeId?: unknown };
  const list = (Array.isArray(f.profiles) ? f.profiles : []).filter((p): p is Raw => Boolean(p) && typeof p === "object");
  const clean = name.trim().slice(0, 40);
  const own = clean ? { name: clean } : {};
  const same = list.find((p) => p.packId === packId);
  const id = same ? String(same.id) : list.some((p) => p.id === "business") ? `biz-${packId}` : "business";
  const profiles = same ? list.map((p) => (p === same ? { ...p, hidden: false, ...own } : p)) : [...list, { id, packId, ...own }];
  return { result: id, next: { ...f, activeId: typeof f.activeId === "string" && f.activeId ? f.activeId : id, custom: true, profiles } };
}
export const paiseText = (paise: number): string => (paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2));
export const amountOf = (typed: string): number => rupeesToPaise(typed) ?? 0;
/** Tags as the app's rules read them: one string. */
export const tagText = (tags: OEntry["tags"]): string => tagsOf(tags).join(",");
