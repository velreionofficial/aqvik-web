/*
======================================
AQVIK PERSONAL OS - Mobile
Module : Dairy (doodh)
File : features/dairy/farm.ts
Purpose : S143: everything of a dairy that is not the milk round itself.
          The animals and what was done for each; the milk they gave and
          what is left of it after the round; what is sold besides milk
          (ghee, paneer, curd); fodder and other costs; one buyer's whole
          account over any days; and the month.

          FODDER IS THE HERD'S. Animals eat from one heap, so nobody can
          say which one ate what: fodder is written once for all of them.
          Only what is done for one animal - medicine, a vaccine, the
          price it was bought at - is kept on that animal.

          Pure; integers only (paise, grams or millilitres).
Version : 1.0 (S143)
======================================
*/
import { dayOf as localDay } from "../report.ts";
import { addDays, daysBetween } from "./small.ts";
import { parseScaled } from "./money.ts";
import type { MixedQty } from "./small.ts";
import { DAIRY_TAG, totalsOf } from "./dairy.ts";
import type { DairyDirection, DairyEntry, MilkKind, RosterRow, Shift } from "./dairy.ts";

/* ---- animals ---- */
export type AnimalState = "milking" | "dry" | "young";
export const ANIMAL_STATES: readonly AnimalState[] = ["milking", "dry", "young"];

export interface Animal {
    id: string; name: string; kind: MilkKind; state: AnimalState;
    /** The number in its ear. */
    tag?: string;
    /** yyyy-mm-dd */
    boughtOn?: string; calvedOn?: string;
    /** The day it was served; it is carrying until it calves or this is cleared. */
    servedOn?: string;
    gone?: { how: "sold" | "died"; on: string };
}

export type CareKind = "ill" | "vaccine" | "served" | "calved" | "dry" | "other";
export const CARE_KINDS: readonly CareKind[] = ["ill", "vaccine", "served", "calved", "dry", "other"];

export interface Care {
    id: string; animalId: string; date: string; kind: CareKind | "bought" | "sold" | "died"; note: string;
    amountPaise: number;
    /** The money entry it wrote. */
    eventId?: string;
    /** When the vaccine or the visit is due again. */
    nextOn?: string;
}

export interface FarmFile { animals: Animal[]; care: Care[]; products: Product[] }

export const here = (a: Animal): boolean => !a.gone;
/** A cow carries about 283 days, a buffalo about 310. */
export const CARRY_DAYS: Readonly<Record<MilkKind, number>> = { cow: 283, buffalo: 310 };
export const calvingDay = (a: Animal): string => (a.servedOn && here(a) ? addDays(a.servedOn, CARRY_DAYS[a.kind]) : "");

/** Names for several added at once: "Cow 3", "Cow 4", going on from the numbers already used. */
export function newNames(animals: readonly Animal[], word: string, count: number): string[] {
    const used = new Set(animals.map((a) => a.name.trim().toLowerCase()));
    const out: string[] = [];
    for (let n = 1; out.length < count; n += 1) { const name = `${word} ${n}`; if (!used.has(name.toLowerCase())) { out.push(name); } }
    return out;
}

export interface Herd { cow: number; buffalo: number; milking: number; carrying: number; young: number }
export function herdOf(animals: readonly Animal[]): Herd {
    const now = animals.filter(here);
    const count = (test: (a: Animal) => boolean) => now.filter(test).length;
    return { cow: count((a) => a.kind === "cow"), buffalo: count((a) => a.kind === "buffalo"), milking: count((a) => a.state === "milking"), carrying: count((a) => Boolean(a.servedOn)), young: count((a) => a.state === "young") };
}

/** The animal after something was written for it. */
export function afterCare(a: Animal, care: Pick<Care, "kind" | "date">): Animal {
    const { servedOn: _s, ...rest } = a;
    switch (care.kind) {
        case "served": return { ...a, servedOn: care.date };
        case "calved": return { ...rest, calvedOn: care.date, state: "milking" };
        case "dry": return { ...a, state: "dry" };
        case "sold": case "died": return { ...a, gone: { how: care.kind, on: care.date } };
        default: return a;
    }
}

export interface Due { animal: Animal; what: "calving" | "care"; on: string; days: number; note: string }
/** What is coming within `ahead` days, or was missed: calvings, and the next vaccine or visit. Only the newest care of a kind and note counts. */
export function dues(file: Pick<FarmFile, "animals" | "care">, today: string, ahead = 15): Due[] {
    const out: Due[] = [];
    for (const animal of file.animals.filter(here)) {
        const calving = calvingDay(animal);
        if (calving) { out.push({ animal, what: "calving", on: calving, days: daysBetween(today, calving), note: "" }); }
        const newest = new Map<string, Care>();
        for (const c of file.care.filter((x) => x.animalId === animal.id)) {
            const key = `${c.kind}|${c.note.trim().toLowerCase()}`;
            const known = newest.get(key);
            if (!known || c.date >= known.date) { newest.set(key, c); }
        }
        for (const c of newest.values()) { if (c.nextOn) { out.push({ animal, what: "care", on: c.nextOn, days: daysBetween(today, c.nextOn), note: c.note }); } }
    }
    return out.filter((d) => d.days <= ahead).sort((a, b) => a.on.localeCompare(b.on));
}

/* ---- the milk they gave ---- */
export interface Yield {
    /** "2026-12-29-morning": one record for a shift, on every phone. */
    id: string; date: string; shift: Shift;
    /** All of it; kept for the house; made into ghee, paneer or curd. Thousandths of a kilo or a litre. */
    ml: number; homeMl: number; usedMl: number;
    /** Each animal's own, when it was measured apart. */
    each?: Record<string, number>;
}
export const yieldId = (date: string, shift: Shift): string => `${date}-${shift}`;
export const yieldFrom = (date: string, shift: Shift, ml: number, homeMl: number, usedMl: number, each?: Record<string, number>): Yield => {
    const own = Object.fromEntries(Object.entries(each ?? {}).filter(([, v]) => v > 0));
    return { id: yieldId(date, shift), date, shift, ml, homeMl, usedMl, ...(Object.keys(own).length > 0 ? { each: own } : {}) };
};

export interface MilkLeft {
    given: number;
    /** What those not written yet usually take. */
    waiting: number;
    /** Left if they all take their usual; below zero there is not enough. */
    left: number;
}
/** What the round leaves of the milk that came. */
export function milkLeft(y: Yield, rows: readonly RosterRow[]): MilkLeft {
    const given = rows.reduce((s, r) => s + (r.entry?.ml ?? 0), 0);
    const waiting = rows.reduce((s, r) => s + (r.entry || r.locked ? 0 : r.usualMl), 0);
    return { given, waiting, left: y.ml - y.homeMl - y.usedMl - given - waiting };
}

/* ---- what is sold besides the round ---- */
export type ProductUnit = "kg" | "litre" | "piece";
export interface Product { id: string; name: string; unit: ProductUnit; ratePaise: number }
export const PRODUCT_IDS = ["milk", "ghee", "paneer", "curd", "khoya", "butter", "chhachh"] as const;
export type ReadyProduct = (typeof PRODUCT_IDS)[number];
export const READY_UNIT: Readonly<Record<ReadyProduct, ProductUnit>> = { milk: "kg", ghee: "kg", paneer: "kg", curd: "kg", khoya: "kg", butter: "kg", chhachh: "litre" };
export const ITEM_TAG = "ditem:";
export const itemOf = (tags: readonly string[]): string => tags.find((t) => t.startsWith(ITEM_TAG))?.slice(ITEM_TAG.length) ?? "";
export const itemPaise = (milli: number, ratePaise: number): number => Math.round((milli * ratePaise) / 1000);

/** A quantity of a product as typed. "250" of something sold by the kilo is 250 g, as with milk; pieces are whole things. */
export function itemQty(text: string, unit: ProductUnit): number | null {
    const t = text.replace(/,/g, "").trim();
    if (unit !== "piece" && /^\d{3,4}$/.test(t) && Number(t) >= 50 && Number(t) <= 5000) { return Number(t); }
    const milli = t === "" ? null : parseScaled(t, 3);
    return milli === null || milli <= 0 ? null : milli;
}

/* ---- fodder and other costs ---- */
/** S159: what is bought for the animals to eat, each with a category of its own; the commonest first. */
const FODDER = {
    bhusa: "Cattle feed / Straw - bhusa",
    green: "Cattle feed / Green fodder",
    bran: "Cattle feed / Wheat bran - chokar",
    mustard: "Cattle feed / Mustard cake - sarson khalli",
    barley: "Cattle feed / Barley flour - jau atta",
    maize: "Cattle feed / Maize flour - makai atta",
    kapila: "Cattle feed / Kapila cattle feed",
    feed: "Cattle feed / Other ready feed - pashu aahar",
    mineral: "Cattle feed / Mineral mixture",
    silage: "Cattle feed / Silage",
    ricebran: "Cattle feed / Rice bran",
    grain: "Cattle feed / Crushed grain - daliya",
    chuni: "Cattle feed / Gram husk - chana chuni",
    dalchuni: "Cattle feed / Pulse husk - dal chuni",
    cake: "Cattle feed / Oil cake - khalli",
    cotton: "Cattle feed / Cottonseed - binola khalli",
    linseed: "Cattle feed / Linseed cake - tisi khalli",
    groundnut: "Cattle feed / Groundnut cake",
    soya: "Cattle feed / Soybean meal",
    calcium: "Cattle feed / Calcium & tonic",
    salt: "Cattle feed / Cattle salt - namak",
    gur: "Cattle feed / Jaggery - gur",
} as const;
export type FeedKind = keyof typeof FODDER | "power" | "other";
export const FEED_KINDS: readonly FeedKind[] = [...(Object.keys(FODDER) as Array<keyof typeof FODDER>), "power", "other"];
/** Shown at once; the rest open on asking. */
export const FEED_COMMON: readonly FeedKind[] = [...FEED_KINDS.slice(0, 9), "power", "other"];
export const FEED_TAG = "feed:";
export const FEED_CATEGORY: Readonly<Record<FeedKind, string>> = { ...FODDER, power: "Utilities / Electricity", other: "Dairy" };
/** The kind of fodder an entry was for: said on it, or by its category when it was written on the expense page; "" when it is not fodder. */
export function fodderOf(tag: string, category: string | null): string {
    if (tag) { return tag in FODDER ? tag : ""; }
    if (category === "Dairy / Cattle feed" || category === "Cattle feed") { return "feed"; }
    return Object.entries(FODDER).find(([, name]) => name === category)?.[0] ?? (category?.startsWith("Cattle feed / ") ? "feed" : "");
}
export const VET_CATEGORY = "Dairy / Vet & medicine";
export const ANIMAL_CATEGORY = "Dairy / Animal purchase";
export const ANIMAL_TAG = "animal:";
export const tagValue = (tags: readonly string[], prefix: string): string => tags.find((t) => t.startsWith(prefix))?.slice(prefix.length) ?? "";
export const tagsOf = (tags: string | null | undefined): string[] => (tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);

/* ---- one buyer's (or farmer's) account ---- */
export interface KhataRow { id: string; type: string; amount: number; occurredAt: string; note: string | null; tags: string | null; accountName?: string | null }

const ADDS = new Set(["lend", "borrow_repayment"]);
const TAKES = new Set(["lend_repayment", "borrow"]);
/** What a khata row does to the balance: a buyer's is what they owe, a farmer's what we owe them. */
const effect = (row: KhataRow, direction: DairyDirection): number => {
    const v = ADDS.has(row.type) ? row.amount : TAKES.has(row.type) ? -row.amount : 0;
    return direction === "sell" ? v : -v;
};
/** The entry a milk bill wrote. Its milk is counted from the register, so it is never counted a second time. */
const isMilkBill = (row: KhataRow): boolean => tagsOf(row.tags).includes(DAIRY_TAG);

/** Due today, with the milk that is not on any bill yet. Below zero they have paid ahead. */
export const dueNow = (rows: readonly KhataRow[], direction: DairyDirection, openPaise: number): number => rows.reduce((s, r) => s + effect(r, direction), 0) + openPaise;

export interface Line { id: string; date: string; what: string; amountPaise: number; /** Paid on the spot: shown, not owed. */ cash?: boolean; account?: string }
export interface Account {
    from: string; to: string;
    /** Owed before the first day; below zero = paid ahead. */
    beforePaise: number;
    milk: DairyEntry[]; milkPaise: number;
    /** Other things taken, and anything else put on the khata. */
    items: Line[]; itemsPaise: number;
    paid: Line[]; paidPaise: number;
    duePaise: number;
}

/**
 * The account of one person from one day to another. `entries` must hold all their milk from `from` to today, billed
 * or not. The balance is worked back from today's, so the paper agrees with the khata whatever the days chosen.
 */
export function accountOf(p: { rows: readonly KhataRow[]; entries: readonly DairyEntry[]; direction: DairyDirection; nowPaise: number; from: string; to: string }): Account {
    const within = (day: string) => day >= p.from && day <= p.to;
    const milk = p.entries.filter((e) => within(e.date)).sort((a, b) => a.date.localeCompare(b.date));
    const moves = p.rows.filter((r) => !isMilkBill(r)).map((r) => ({ row: r, day: localDay(r.occurredAt), v: effect(r, p.direction) }));
    const line = (m: (typeof moves)[number]): Line => ({ id: m.row.id, date: m.day, what: m.row.note ?? "", amountPaise: Math.abs(m.v), ...(m.row.accountName ? { account: m.row.accountName } : {}) });
    const byDay = (a: Line, b: Line) => a.date.localeCompare(b.date);
    const mine = moves.filter((m) => within(m.day));
    const items = [...mine.filter((m) => m.v > 0).map(line), ...mine.filter((m) => m.v === 0 && m.row.type === "income" && itemOf(tagsOf(m.row.tags))).map((m) => ({ ...line(m), amountPaise: m.row.amount, cash: true }))].sort(byDay);
    const paid = mine.filter((m) => m.v < 0).map(line).sort(byDay);
    const sum = (list: readonly { amountPaise: number }[]) => list.reduce((s, x) => s + x.amountPaise, 0);
    const milkPaise = sum(milk); const itemsPaise = sum(items.filter((i) => !i.cash)); const paidPaise = sum(paid);
    const after = sum(p.entries.filter((e) => e.date > p.to)) + moves.filter((m) => m.day > p.to).reduce((s, m) => s + m.v, 0);
    const duePaise = p.nowPaise - after;
    return { from: p.from, to: p.to, beforePaise: duePaise - milkPaise - itemsPaise + paidPaise, milk, milkPaise, items, itemsPaise, paid, paidPaise, duePaise };
}

/* ---- the month ---- */
export interface BookRow { type: string; amount: number; categoryName: string | null; tags: string | null; note?: string | null; accountId: string | null }
export interface MonthBook {
    madeMl: number; homeMl: number; usedMl: number; sold: MixedQty; bought: MixedQty;
    milkPaise: number; itemsPaise: number; otherInPaise: number;
    /** Fodder by kind, vet, bought milk and the rest. */
    feedPaise: number; feeds: Array<{ kind: string; paise: number }>; vetPaise: number; boughtPaise: number; otherPaise: number;
    /** Animals bought and sold are not a month's running cost: shown apart. */
    animalsOutPaise: number; animalsInPaise: number;
    inPaise: number; outPaise: number; profitPaise: number;
    /** What a kilo (or litre) of our own milk cost to make; 0 when it was not written how much came. */
    perUnitPaise: number;
}

/** One month of the dairy: milk by the day it was given, whether billed or not; everything else from the money entries. */
export function monthBook(p: { yields: readonly Yield[]; sold: readonly DairyEntry[]; bought: readonly DairyEntry[]; rows: readonly BookRow[] }): MonthBook {
    const add = (f: (y: Yield) => number) => p.yields.reduce((s, y) => s + f(y), 0);
    const feeds = new Map<string, number>();
    let [items, otherIn, vet, other, animalsOut, animalsIn] = [0, 0, 0, 0, 0, 0];
    for (const row of p.rows) {
        const tags = tagsOf(row.tags);
        if (tags.includes(DAIRY_TAG) || tags.includes("old:due")) { continue; }
        const animal = tagValue(tags, ANIMAL_TAG) !== "";
        const credit = row.type === "borrow" && row.accountId === null && !tags.some((t) => t.startsWith("staff:"));
        if (row.type === "income" || (row.type === "lend" && row.accountId === null && tags.some((t) => t.startsWith("cust:")))) {
            if (animal) { animalsIn += row.amount; } else if (itemOf(tags) || /^Dairy \//.test(row.categoryName ?? "")) { items += row.amount; } else { otherIn += row.amount; }
        } else if (row.type === "expense" || credit) {
            const feed = fodderOf(tagValue(tags, FEED_TAG), row.categoryName);
            if (row.categoryName === ANIMAL_CATEGORY) { animalsOut += row.amount; }
            else if (row.categoryName === VET_CATEGORY) { vet += row.amount; }
            else if (feed) { feeds.set(feed, (feeds.get(feed) ?? 0) + row.amount); }
            else { other += row.amount; }
        }
    }
    const sold = totalsOf(p.sold); const bought = totalsOf(p.bought);
    const feedPaise = [...feeds.values()].reduce((a, b) => a + b, 0);
    const inPaise = sold.amountPaise + items + otherIn; const outPaise = feedPaise + vet + other + bought.amountPaise;
    const madeMl = add((y) => y.ml);
    return {
        madeMl, homeMl: add((y) => y.homeMl), usedMl: add((y) => y.usedMl), sold: { ml: sold.ml, ...(sold.grams ? { grams: sold.grams } : {}) }, bought: { ml: bought.ml, ...(bought.grams ? { grams: bought.grams } : {}) },
        milkPaise: sold.amountPaise, itemsPaise: items, otherInPaise: otherIn,
        feedPaise, feeds: [...feeds.entries()].map(([kind, paise]) => ({ kind, paise })).sort((a, b) => b.paise - a.paise), vetPaise: vet, boughtPaise: bought.amountPaise, otherPaise: other,
        animalsOutPaise: animalsOut, animalsInPaise: animalsIn, inPaise, outPaise, profitPaise: inPaise - outPaise,
        perUnitPaise: madeMl > 0 ? Math.round(((feedPaise + vet + other) * 1000) / madeMl) : 0,
    };
}

/** What each animal gave over the days it was measured apart, most first. */
export function animalYields(yields: readonly Yield[]): Array<{ id: string; ml: number; days: number }> {
    const out = new Map<string, { ml: number; days: Set<string> }>();
    for (const y of yields) {
        for (const [id, ml] of Object.entries(y.each ?? {})) {
            const mine = out.get(id) ?? { ml: 0, days: new Set<string>() };
            mine.ml += ml; mine.days.add(y.date); out.set(id, mine);
        }
    }
    return [...out.entries()].map(([id, v]) => ({ id, ml: v.ml, days: v.days.size })).sort((a, b) => b.ml - a.ml);
}

export const monthLast = (month: string): string => { const [y, m] = month.split("-").map(Number) as [number, number]; return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
