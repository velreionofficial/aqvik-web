/**
 * AQVIK on the web (S85): monthly fees and rent, as the app keeps them in
 * "fees.json" - who pays how much each month, and which months have been
 * charged. A read-only port of the app's features/fees: charging the month
 * and "money received" stay in the app, where they are written to the
 * khata as udhaar. What a person still owes is their own udhaar balance,
 * the same figure the Customers tab shows. Pure; tested in fees.test.ts.
 */
export type FeesKind = "gym" | "coaching" | "rental";
export interface FeeMember { partyId: string; name: string; phone: string; feePaise: number; since: string; label: string; active: boolean }
export interface FeeCharge { partyId: string; month: string; amountPaise: number }
export type FeeState = "due" | "clear" | "notCharged" | "stopped";
export interface FeeRow { member: FeeMember; state: FeeState; pendingPaise: number }

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export const kindOfPack = (packId: string): FeesKind => (packId === "coaching" ? "coaching" : packId === "rental" ? "rental" : "gym");

export const WORDS: Record<FeesKind, { people: string; fee: string; label: string }> = {
  gym: { people: "Members", fee: "Fee", label: "Plan" },
  coaching: { people: "Students", fee: "Fee", label: "Batch" },
  rental: { people: "Tenants", fee: "Rent", label: "Room / flat" },
};

export function parseFees(raw: unknown): { members: FeeMember[]; charges: FeeCharge[] } {
  const body = (raw && typeof raw === "object" ? raw : {}) as { members?: unknown; charges?: unknown };
  const members: FeeMember[] = [];
  for (const m of (Array.isArray(body.members) ? body.members : []) as Array<Record<string, unknown> | null>) {
    if (!m || !str(m.partyId) || !str(m.name) || !Number.isInteger(m.feePaise) || (m.feePaise as number) <= 0 || !MONTH.test(str(m.since))) continue;
    if (members.some((x) => x.partyId === m.partyId)) continue;
    members.push({ partyId: str(m.partyId), name: str(m.name), phone: str(m.phone), feePaise: m.feePaise as number, since: str(m.since), label: str(m.label), active: m.active !== false });
  }
  const charges: FeeCharge[] = [];
  for (const c of (Array.isArray(body.charges) ? body.charges : []) as Array<Record<string, unknown> | null>) {
    if (!c || !str(c.partyId) || !MONTH.test(str(c.month)) || !Number.isInteger(c.amountPaise) || (c.amountPaise as number) <= 0) continue;
    if (charges.some((x) => x.partyId === c.partyId && x.month === c.month)) continue;
    charges.push({ partyId: str(c.partyId), month: str(c.month), amountPaise: c.amountPaise as number });
  }
  return { members, charges };
}

/** Each member with what they still owe; those who owe first, largest first. */
export function feeRows(members: readonly FeeMember[], charges: readonly FeeCharge[], pending: Readonly<Record<string, number>>, month: string): FeeRow[] {
  const order: Record<FeeState, number> = { due: 0, notCharged: 1, clear: 2, stopped: 3 };
  return members.map((member): FeeRow => {
    const pendingPaise = Math.max(0, pending[member.partyId] ?? 0);
    const charged = charges.some((c) => c.partyId === member.partyId && c.month === month);
    const state: FeeState = pendingPaise > 0 ? "due" : !member.active ? "stopped" : charged ? "clear" : "notCharged";
    return { member, state, pendingPaise };
  }).sort((a, b) => order[a.state] - order[b.state] || b.pendingPaise - a.pendingPaise || a.member.name.localeCompare(b.member.name));
}

export interface FeesSummary { members: number; monthlyPaise: number; chargedPaise: number; toChargeCount: number; duePaise: number; dueCount: number }

export function feesSummary(members: readonly FeeMember[], charges: readonly FeeCharge[], rows: readonly FeeRow[], month: string): FeesSummary {
  const active = members.filter((m) => m.active);
  const due = rows.filter((r) => r.state === "due");
  return {
    members: active.length,
    monthlyPaise: active.reduce((s, m) => s + m.feePaise, 0),
    chargedPaise: charges.filter((c) => c.month === month).reduce((s, c) => s + c.amountPaise, 0),
    toChargeCount: active.filter((m) => m.since <= month && !charges.some((c) => c.partyId === m.partyId && c.month === month)).length,
    duePaise: due.reduce((s, r) => s + r.pendingPaise, 0),
    dueCount: due.length,
  };
}
