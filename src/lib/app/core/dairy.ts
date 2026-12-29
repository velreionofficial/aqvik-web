/*
======================================

AQVIK PERSONAL OS - Mobile

Module : Dairy (doodh)

File : features/dairy/dairy.ts

Purpose : S75: the milk register, as pure functions. A milkman sells
          milk to households and hotels every morning and evening and
          bills them once a month; a small collection centre buys milk
          from farmers, often priced on fat, and pays them every ten or
          fifteen days. Both keep the same register: who, which day,
          which shift, how many litres, at what rate.

          HOW MONEY MOVES. A day's milk is only written in the register;
          nothing goes into the books until the bill. "Make bill" puts the
          period's total on the member's khata in one entry: a credit
          sale to a customer (they owe), or a credit purchase from a
          farmer (you owe). Money received or paid later is the khata's
          ordinary entry. A billed period is closed: its days cannot be
          changed, so a bill never disagrees with its register.

          Integers only: millilitres, fat in tenths (4.5% = 45), paise.

          S106 - KILO AND PAUAA. A village sells milk by weight: a pauaa
          is 250 g, four make a kilo. A person can be on kilos instead of
          litres; `ml` then holds grams. Both are thousandths of what the
          rate is for, so every amount is worked out the same way. Each
          entry keeps the unit it was written in.

Version : 1.0 (S75)

======================================
*/

import { findNames } from "./findNames.ts";
import { parseScaled } from "./money.ts";
import type { MixedQty, WeightUnit } from "./small.ts";

export type DairyDirection = "sell" | "buy";
export type DairyPricing = "litre" | "fat";
export type Shift = "morning" | "evening";
export const SHIFTS: readonly Shift[] = ["morning", "evening"];

/** S102: cow and buffalo milk have their own price, and one house often takes both. */
export type MilkKind = "cow" | "buffalo";

/** S102: the other milk the same person takes or gives: its own usual litres and its own rate. */
export interface SecondMilk {
    morningMl: number; eveningMl: number; ratePaise: number; fatRatePaise: number; usualFatX10: number;
    /** Not taken any more. Kept, so days already written with it can still be seen and corrected. */
    off?: boolean;
}

export interface DairyMember {
    /** The register's own id for the person. For someone added online (and for everyone before S102) it is the khata party too. */
    partyId: string;
    /**
     * S102: the khata party, when it is not `partyId`: a person added with no internet gets a local id and
     * their khata is opened later. "" = not opened yet.
     */
    khataId?: string;
    /** S106: "kg" when their milk is weighed. Missing = litres. */
    unit?: "kg";
    /** Which milk this is. Missing = simply "milk". */
    milk?: MilkKind;
    second?: SecondMilk;
    name: string;
    phone: string;
    direction: DairyDirection;
    /** Usual milk per shift, in ml. 0 = none in that shift. */
    morningMl: number;
    eveningMl: number;
    pricing: DairyPricing;
    /** Rate per litre (litre pricing). */
    ratePaise: number;
    /** Rate per fat point per litre (fat pricing): amount = litres x fat x this. */
    fatRatePaise: number;
    /** Usual fat in tenths, used when filling the usual milk in one tap. */
    usualFatX10: number;
    active: boolean;
    /** S143: the lane or side of the village they live on, to walk the round by. Missing = not said. */
    area?: string;
}

export interface DairyEntry {
    id: string;
    partyId: string;
    /** yyyy-mm-dd */
    date: string;
    shift: Shift;
    ml: number;
    /** 0 when the member is priced per litre. */
    fatX10: number;
    amountPaise: number;
    /** S102: true for the member's second milk. Missing = the main one. */
    second?: boolean;
    /** S106: "kg" when `ml` holds grams. */
    unit?: "kg";
    /** Which milk it was that day, for the bill. */
    milk?: MilkKind;
}

export interface DairyBill {
    id: string;
    /** S102: the khata entry it wrote, so the bill can be taken back. Missing on older bills. */
    eventId?: string;
    partyId: string;
    /** The period it covers, both days included. */
    from: string;
    to: string;
    ml: number;
    /** S106: how much of `ml` was weighed (grams). Missing = none. */
    grams?: number;
    amountPaise: number;
    /** When it was written to the khata. */
    postedAt: string;
}

/** Fat a real reading can have: 2.0% (thin cow milk) to 15.0% (rich buffalo milk). */
export const FAT_MIN_X10 = 20;
export const FAT_MAX_X10 = 150;

/**
 * A quantity as typed ("2", "1.5", "0.25") to thousandths; null when it is not one. `household` (S106): milk
 * sold to one person. Nobody is given 250 kilos in a morning, so "250" there means 250 g, as it is said.
 */
export function mlOf(text: string, household = false): number | null {
    const t = text.replace(/,/g, "").trim();
    if (t === "") { return 0; }
    if (household && /^\d{3,4}$/.test(t) && Number(t) >= 100 && Number(t) <= 5000) { return Number(t); }
    const ml = parseScaled(t, 3);
    return ml === null || ml < 0 ? null : ml;
}

/** "4.5" -> 45; null when it is not a fat reading. */
export function fatOf(text: string): number | null {
    const t = text.trim();
    if (!/^\d{1,2}(\.\d)?$/.test(t)) { return null; }
    const x10 = Math.round(Number(t) * 10);
    return x10 >= FAT_MIN_X10 && x10 <= FAT_MAX_X10 ? x10 : null;
}

/** "1.5" from 1500, "2" from 2000, "0.25" from 250. */
export function litresText(ml: number): string {
    const whole = Math.floor(ml / 1000);
    const rest = ml % 1000;
    if (rest === 0) { return String(whole); }
    return `${whole}.${String(rest).padStart(3, "0").replace(/0+$/, "")}`;
}

export function fatText(x10: number): string {
    return `${Math.floor(x10 / 10)}.${x10 % 10}`;
}

export const unitOf = (x: { unit?: "kg" }): WeightUnit => (x.unit === "kg" ? "kg" : "litre");

/** What a shift's milk is worth. */
export function amountFor(member: Pick<DairyMember, "pricing" | "ratePaise" | "fatRatePaise">, ml: number, fatX10: number): number {
    if (ml <= 0) { return 0; }
    if (member.pricing === "fat") {
        return Math.round((ml * fatX10 * member.fatRatePaise) / 10_000);
    }
    return Math.round((ml * member.ratePaise) / 1000);
}

export const otherMilk = (milk: MilkKind): MilkKind => (milk === "cow" ? "buffalo" : "cow");

/** The khata this member's money goes to; "" while it is still to be opened. */
export const khataOf = (m: Pick<DairyMember, "partyId" | "khataId">): string => m.khataId ?? m.partyId;

/** The second milk as a member of its own: same person, its own litres and rate. */
export function secondOf(m: DairyMember): DairyMember | null {
    if (!m.second) { return null; }
    const { off: _off, ...own } = m.second;
    return { ...m, ...own, milk: otherMilk(m.milk ?? "cow") };
}

/** What the form offers: one plain milk, cow, buffalo, or both. */
export type MilkChoice = "" | MilkKind | "both";
export const milkChoiceOf = (m: DairyMember): MilkChoice => (m.second && !m.second.off ? "both" : m.milk ?? "");

export type MemberProblem = "name" | "rate" | "fatRate" | "fat" | "quantity";

export interface MemberDraft {
    name: string; phone: string; direction: DairyDirection; pricing: DairyPricing;
    morning: string; evening: string; rate: string; fatRate: string; usualFat: string;
    /** S106 */
    unit?: WeightUnit;
    /** S102 */
    milk?: MilkChoice;
    /** S143 */
    area?: string;
    morning2?: string; evening2?: string; rate2?: string; fatRate2?: string; usualFat2?: string;
}

/** The draft's second milk as a draft of its own. */
const secondDraft = (d: MemberDraft): MemberDraft => ({
    ...d, milk: "", morning: d.morning2 ?? "", evening: d.evening2 ?? "", rate: d.rate2 ?? "", fatRate: d.fatRate2 ?? "", usualFat: d.usualFat2 ?? "",
});

export function memberProblem(d: MemberDraft): MemberProblem | null {
    if (!d.name.trim()) { return "name"; }
    const household = d.direction === "sell";
    if (mlOf(d.morning, household) === null || mlOf(d.evening, household) === null) { return "quantity"; }
    if (d.pricing === "litre") {
        const rate = parseScaled(d.rate.replace(/,/g, ""), 2);
        if (rate === null || rate <= 0) { return "rate"; }
    } else {
        const fatRate = parseScaled(d.fatRate.replace(/,/g, ""), 2);
        if (fatRate === null || fatRate <= 0) { return "fatRate"; }
        if (d.usualFat.trim() !== "" && fatOf(d.usualFat) === null) { return "fat"; }
    }
    return d.milk === "both" ? memberProblem(secondDraft(d)) : null;
}

/** Milk choice and second milk as saved. What is written already keeps its meaning: the main milk stays the main one. */
function milkFields(d: MemberDraft, previous?: DairyMember): Pick<DairyMember, "milk" | "second"> {
    if (d.milk === "both") {
        const own = memberFrom(secondDraft(d), "");
        return {
            milk: previous?.milk ?? "cow",
            second: { morningMl: own.morningMl, eveningMl: own.eveningMl, ratePaise: own.ratePaise, fatRatePaise: own.fatRatePaise, usualFatX10: own.usualFatX10 },
        };
    }
    return { ...(d.milk ? { milk: d.milk } : {}), ...(previous?.second ? { second: { ...previous.second, off: true } } : {}) };
}

export function memberFrom(d: MemberDraft, partyId: string, previous?: DairyMember): DairyMember {
    return {
        partyId,
        ...(previous?.khataId !== undefined ? { khataId: previous.khataId } : {}),
        ...(d.unit === "kg" ? { unit: "kg" as const } : {}),
        ...milkFields(d, previous),
        name: d.name.trim(),
        phone: d.phone.trim(),
        direction: d.direction,
        morningMl: mlOf(d.morning, d.direction === "sell") ?? 0,
        eveningMl: mlOf(d.evening, d.direction === "sell") ?? 0,
        pricing: d.pricing,
        ratePaise: parseScaled(d.rate.replace(/,/g, ""), 2) ?? previous?.ratePaise ?? 0,
        fatRatePaise: parseScaled(d.fatRate.replace(/,/g, ""), 2) ?? previous?.fatRatePaise ?? 0,
        usualFatX10: fatOf(d.usualFat) ?? previous?.usualFatX10 ?? 0,
        active: previous?.active ?? true,
        ...((d.area ?? previous?.area ?? "").trim() ? { area: (d.area ?? previous?.area ?? "").trim() } : {}),
    };
}

export function usualMl(member: DairyMember, shift: Shift): number {
    return shift === "morning" ? member.morningMl : member.eveningMl;
}

/** The day after the member's last bill, or "" when never billed. */
export function lastBilledDay(bills: readonly DairyBill[], partyId: string): string {
    return bills.filter((b) => b.partyId === partyId).reduce((max, b) => (b.to > max ? b.to : max), "");
}

/** A day already on a bill cannot be changed. */
export function isLocked(bills: readonly DairyBill[], partyId: string, date: string): boolean {
    return bills.some((b) => b.partyId === partyId && date >= b.from && date <= b.to);
}

export interface RosterRow {
    member: DairyMember; entry: DairyEntry | null; usualMl: number; locked: boolean;
    /** S102: this row is the member's second milk; `member` then carries that milk's litres and rate. */
    second?: boolean;
}

export const rowKey = (row: RosterRow): string => (row.second ? `${row.member.partyId}#2` : row.member.partyId);

/** Who is on the round this shift, and what has been written for them. Active members only, in the given order. */
export function roster(
    members: readonly DairyMember[], entries: readonly DairyEntry[], bills: readonly DairyBill[],
    date: string, shift: Shift, direction: DairyDirection,
): RosterRow[] {
    return members
        .filter((m) => m.active && m.direction === direction)
        .flatMap((member): RosterRow[] => {
            const written = entries.filter((e) => e.partyId === member.partyId && e.date === date && e.shift === shift);
            const locked = isLocked(bills, member.partyId, date);
            const main: RosterRow = { member, entry: written.find((e) => !e.second) ?? null, usualMl: usualMl(member, shift), locked };
            const other = secondOf(member);
            const otherEntry = written.find((e) => e.second) ?? null;
            if (!other || (member.second?.off && !otherEntry)) { return [main]; }
            return [main, { member: other, entry: otherEntry, usualMl: member.second?.off ? 0 : usualMl(other, shift), locked, second: true }];
        });
}

/** Rows whose name or phone matches what is typed: any word of the name, by its start. */
export function findRows(rows: readonly RosterRow[], typed: string): RosterRow[] {
    const ids = new Set(findNames(rows.map((r) => ({ id: r.member.partyId, name: r.member.name, phone: r.member.phone })), typed).map((m) => m.id));
    return rows.filter((r) => ids.has(r.member.partyId));
}

/**
 * "Everyone got their usual": an entry for each member on the round with
 * a usual quantity this shift and nothing written yet. A fat-priced member
 * needs a usual fat to be filled this way; without one they are left for
 * a reading.
 */
export function fillUsual(rows: readonly RosterRow[], date: string, shift: Shift, newId: () => string): DairyEntry[] {
    return rows
        .filter((r) => !r.entry && !r.locked && r.usualMl > 0 && (r.member.pricing === "litre" || r.member.usualFatX10 > 0))
        .map((r) => {
            const fatX10 = r.member.pricing === "fat" ? r.member.usualFatX10 : 0;
            return {
                id: newId(), partyId: r.member.partyId, date, shift, ml: r.usualMl, fatX10,
                amountPaise: amountFor(r.member, r.usualMl, fatX10), ...marks(r.member, r.second),
            };
        });
}

/** What an entry remembers about which milk it was. */
const marks = (member: DairyMember, second?: boolean): Pick<DairyEntry, "second" | "milk" | "unit"> =>
    ({ ...(member.unit === "kg" ? { unit: "kg" as const } : {}), ...(second ? { second: true } : {}), ...(member.milk ? { milk: member.milk } : {}) });

/** An entry for one member with a new quantity (and fat); null removes it (0 litres). */
export function entryWith(member: DairyMember, existing: DairyEntry | null, date: string, shift: Shift, ml: number, fatX10: number, newId: () => string, second?: boolean): DairyEntry | null {
    if (ml <= 0) { return null; }
    const fat = member.pricing === "fat" ? fatX10 : 0;
    return {
        id: existing?.id ?? newId(), partyId: member.partyId, date, shift, ml, fatX10: fat,
        amountPaise: amountFor(member, ml, fat), ...marks(member, second),
    };
}

/**
 * S143: "did not take any today", written down. Before, it only removed the entry, so the round still counted
 * them as left and the button for everyone's usual milk wrote what they had not taken.
 */
export function noneEntry(member: DairyMember, existing: DairyEntry | null, date: string, shift: Shift, newId: () => string, second?: boolean): DairyEntry {
    return { id: existing?.id ?? newId(), partyId: member.partyId, date, shift, ml: 0, fatX10: 0, amountPaise: 0, ...marks(member, second) };
}

/** `ml` counts everything; `grams` is the part of it that was weighed (left out when there is none). */
export interface Totals extends MixedQty { amountPaise: number; entries: number }

const gramsOf = (entries: readonly DairyEntry[]): number => entries.reduce((s, e) => s + (e.unit === "kg" ? e.ml : 0), 0);

export function totalsOf(entries: readonly DairyEntry[]): Totals {
    const grams = gramsOf(entries);
    const all = entries.reduce((t, e) => ({ ml: t.ml + e.ml, amountPaise: t.amountPaise + e.amountPaise, entries: t.entries + 1 }), { ml: 0, amountPaise: 0, entries: 0 });
    return grams > 0 ? { ...all, grams } : all;
}

/** Average fat of a member's milk over a period, weighted by litres. 0 when none was measured. */
export function averageFatX10(entries: readonly DairyEntry[]): number {
    const measured = entries.filter((e) => e.fatX10 > 0);
    const ml = measured.reduce((s, e) => s + e.ml, 0);
    return ml > 0 ? Math.round(measured.reduce((s, e) => s + e.ml * e.fatX10, 0) / ml) : 0;
}

export interface DayLine { date: string; morningMl: number; eveningMl: number; amountPaise: number; morningGrams?: number; eveningGrams?: number }

/** One line per day with milk, newest first. */
export function dayLines(entries: readonly DairyEntry[]): DayLine[] {
    const days = new Map<string, DayLine>();
    for (const e of entries) {
        const line = days.get(e.date) ?? { date: e.date, morningMl: 0, eveningMl: 0, amountPaise: 0 };
        if (e.shift === "morning") { line.morningMl += e.ml; } else { line.eveningMl += e.ml; }
        if (e.unit === "kg") { if (e.shift === "morning") { line.morningGrams = (line.morningGrams ?? 0) + e.ml; } else { line.eveningGrams = (line.eveningGrams ?? 0) + e.ml; } }
        line.amountPaise += e.amountPaise;
        days.set(e.date, line);
    }
    return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}

/** What the next bill covers: from the day after the last bill (or the first entry) up to `upTo`. */
export function billPeriod(entries: readonly DairyEntry[], bills: readonly DairyBill[], partyId: string, upTo: string): { from: string; to: string; entries: DairyEntry[] } | null {
    const after = lastBilledDay(bills, partyId);
    const open = entries.filter((e) => e.partyId === partyId && e.date > after && e.date <= upTo);
    if (open.length === 0) { return null; }
    const from = open.reduce((min, e) => (e.date < min ? e.date : min), open[0]?.date ?? "");
    return { from, to: upTo, entries: open };
}

/**
 * S102: the day a bill is offered up to. Billing "up to today" in the morning closed the day before the evening's
 * milk was written, and it could not be added any more: until 8 at night, yesterday is offered.
 */
export function billDay(now: Date): string {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < 20 ? 1 : 0));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** S102: what each person's next bill would come to, for billing the whole round at once. Nothing open = not listed. */
export interface OpenBill { member: DairyMember; from: string; to: string; totals: Totals }
export function openBills(members: readonly DairyMember[], entries: readonly DairyEntry[], bills: readonly DairyBill[], direction: DairyDirection, upTo: string): OpenBill[] {
    return members.filter((m) => m.direction === direction).flatMap((member) => {
        const period = billPeriod(entries, bills, member.partyId, upTo);
        const totals = period ? totalsOf(period.entries) : null;
        return period && totals && totals.amountPaise > 0 ? [{ member, from: period.from, to: period.to, totals }] : [];
    });
}

/** The latest bill of a person: the only one that can be taken back, so that no gap opens between bills. */
export function latestBill(bills: readonly DairyBill[], partyId: string): DairyBill | null {
    return bills.filter((b) => b.partyId === partyId).reduce<DairyBill | null>((last, b) => (!last || b.to > last.to ? b : last), null);
}

/**
 * The khata entry's id is made from the person, the first day billed and how many of their bills were taken
 * back: a bill interrupted half way is recognised and finished, never charged twice.
 */
export const billEventId = (partyId: string, from: string, undone: number): string => `dairy-${partyId}-${from}${undone > 0 ? `-${undone}` : ""}`;

export interface BillEvent {
    type: "lend" | "borrow";
    amount: number;
    borrowLendId: string;
    note: string;
    tags: string[];
}

export const DAIRY_TAG = "dairy";

/** The one khata entry a bill writes: a credit sale (they owe) or a credit purchase (you owe). */
export function billEvent(member: DairyMember, from: string, to: string, totals: Totals): BillEvent {
    const span = `${from.split("-").reverse().join("-")} to ${to.split("-").reverse().join("-")}`;
    const kg = totals.grams ?? 0;
    const litres = [totals.ml - kg > 0 || kg === 0 ? `${litresText(totals.ml - kg)} L` : "", kg > 0 ? `${litresText(kg)} kg` : ""].filter(Boolean).join(" + ");
    const khata = khataOf(member);
    return member.direction === "sell"
        ? { type: "lend", amount: totals.amountPaise, borrowLendId: khata, note: `Milk ${span}: ${litres}`, tags: ["book:shop", `cust:${khata}`, DAIRY_TAG] }
        : { type: "borrow", amount: totals.amountPaise, borrowLendId: khata, note: `Milk bought ${span}: ${litres}`, tags: ["book:shop", DAIRY_TAG] };
}

/** The months ("2026-12") a span of days touches, for reading the month files. At most 36 (three years). */
export function monthsBetween(from: string, to: string): string[] {
    const out: string[] = [];
    let [y, m] = from.slice(0, 7).split("-").map(Number) as [number, number];
    const [ty, tm] = to.slice(0, 7).split("-").map(Number) as [number, number];
    while (y < ty || (y === ty && m <= tm)) {
        out.push(`${y}-${String(m).padStart(2, "0")}`);
        m += 1;
        if (m > 12) { m = 1; y += 1; }
        if (out.length >= 36) { break; }
    }
    return out;
}
