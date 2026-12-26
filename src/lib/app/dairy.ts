/**
 * AQVIK on the web (S75): the milk register the app keeps - members and
 * bills in "dairy-members.json", each month's morning and evening milk in
 * "dairy-YYYY-MM.json". A read-only port of the app's features/dairy:
 * this month per person, and what is not billed yet. Making the bill stays
 * in the app, where it is written to the khata. Pure; tested in dairy.test.ts.
 */
export interface DairyMember {
  partyId: string; name: string; phone: string; direction: "sell" | "buy";
  morningMl: number; eveningMl: number; pricing: "litre" | "fat"; ratePaise: number; fatRatePaise: number; active: boolean;
}
/** S102: a person can take cow and buffalo milk, each at its own rate. */
export type MilkKind = "cow" | "buffalo";
export interface DairyEntry { id: string; /** S106: the milk was weighed: `ml` holds grams. */ unit?: "kg"; milk?: MilkKind; partyId: string; date: string; shift: "morning" | "evening"; ml: number; fatX10: number; amountPaise: number }
export interface DairyBill { id: string; partyId: string; from: string; to: string; ml: number; amountPaise: number }

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function parseMembers(raw: unknown): { members: DairyMember[]; bills: DairyBill[] } {
  const body = (raw && typeof raw === "object" ? raw : {}) as { members?: unknown; bills?: unknown };
  const members = (Array.isArray(body.members) ? body.members : [])
    .filter((m): m is Record<string, unknown> => Boolean(m) && typeof (m as { partyId?: unknown }).partyId === "string")
    .map((m) => ({
      partyId: str(m.partyId), name: str(m.name), phone: str(m.phone), direction: m.direction === "buy" ? "buy" as const : "sell" as const,
      morningMl: num(m.morningMl), eveningMl: num(m.eveningMl), pricing: m.pricing === "fat" ? "fat" as const : "litre" as const,
      ratePaise: num(m.ratePaise), fatRatePaise: num(m.fatRatePaise), active: m.active !== false,
    }));
  const bills = (Array.isArray(body.bills) ? body.bills : [])
    .filter((b): b is Record<string, unknown> => Boolean(b) && typeof (b as { partyId?: unknown }).partyId === "string")
    .map((b) => ({ id: str(b.id), partyId: str(b.partyId), from: str(b.from), to: str(b.to), ml: num(b.ml), amountPaise: num(b.amountPaise) }));
  return { members, bills };
}

export function parseEntries(raw: unknown): DairyEntry[] {
  return (Array.isArray(raw) ? raw : [])
    .filter((e): e is Record<string, unknown> => Boolean(e) && typeof (e as { partyId?: unknown }).partyId === "string" && typeof (e as { date?: unknown }).date === "string")
    .map((e) => ({ id: str(e.id), partyId: str(e.partyId), date: str(e.date), shift: e.shift === "evening" ? "evening" as const : "morning" as const, ml: num(e.ml), fatX10: num(e.fatX10), amountPaise: num(e.amountPaise),
      ...(e.milk === "cow" || e.milk === "buffalo" ? { milk: e.milk } : {}), ...(e.unit === "kg" ? { unit: "kg" as const } : {}) }));
}

export const monthFileName = (month: string) => `dairy-${month}.json`;

export interface MemberMonth { member: DairyMember; ml: number; /** The part of `ml` that was in kilos. */ grams: number; amountPaise: number; days: number; openPaise: number; lastBillTo: string; /** Each milk, only when both were taken. */ split?: Record<MilkKind, string> }

const totals = (list: readonly DairyEntry[]) => ({ ml: list.reduce((s, e) => s + e.ml, 0), grams: list.reduce((s, e) => s + (e.unit === "kg" ? e.ml : 0), 0) });

/** Each member's month, and what of it is after their last bill. Sellers first, then by name. */
export function monthRows(members: readonly DairyMember[], bills: readonly DairyBill[], entries: readonly DairyEntry[]): MemberMonth[] {
  return members
    .map((member) => {
      const mine = entries.filter((e) => e.partyId === member.partyId);
      const lastBillTo = bills.filter((b) => b.partyId === member.partyId).reduce((max, b) => (b.to > max ? b.to : max), "");
      const of = (milk: MilkKind) => mine.filter((e) => e.milk === milk);
      const [cow, buffalo] = [of("cow"), of("buffalo")];
      return {
        member, ...(cow.length > 0 && buffalo.length > 0 ? { split: { cow: quantity(totals(cow)), buffalo: quantity(totals(buffalo)) } } : {}),
        ...totals(mine),
        amountPaise: mine.reduce((s, e) => s + e.amountPaise, 0),
        days: new Set(mine.map((e) => e.date)).size,
        openPaise: mine.filter((e) => e.date > lastBillTo).reduce((s, e) => s + e.amountPaise, 0),
        lastBillTo,
      };
    })
    .filter((row) => row.member.active || row.ml > 0)
    .sort((a, b) => (a.member.direction === b.member.direction ? a.member.name.localeCompare(b.member.name) : a.member.direction === "sell" ? -1 : 1));
}

export function litres(ml: number): string {
  const whole = Math.floor(ml / 1000);
  const rest = ml % 1000;
  return rest === 0 ? String(whole) : `${whole}.${String(rest).padStart(3, "0").replace(/0+$/, "")}`;
}

/** "2 L", "1.25 kg", "250 g", or both units side by side: kilos and litres are never added into one figure. */
export function quantity(q: { ml: number; grams: number }): string {
  const one = (milli: number, whole: string, small: string) => (milli > 0 && milli < 1000 ? `${milli} ${small}` : `${litres(milli)} ${whole}`);
  const rest = q.ml - q.grams;
  return [rest > 0 || q.grams === 0 ? one(rest, "L", "ml") : "", q.grams > 0 ? one(q.grams, "kg", "g") : ""].filter(Boolean).join(" + ");
}
