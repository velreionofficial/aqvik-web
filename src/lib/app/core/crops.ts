/*
======================================
AQVIK PERSONAL OS - Mobile
Module : Crops (kisan)
File : features/crops/crops.ts
Purpose : S86. A farmer's money, crop by crop. A CROP is one sowing:
          wheat this rabi on 3 bigha. Everything spent on it and
          everything it sold for carries its tag (crop:<id>), so the
          one question a farmer asks has one answer: did this crop
          make money, and how much per bigha.

          THE MANDI SALE is weight x rate, less what the mandi cut
          (commission, hamali, tulai, market fee - different in every
          yard, so the farmer types the one figure on the parchi, not
          a percentage we would have to guess). What is written to
          the khata is what actually came to the farmer; the weight,
          the rate and the cut stay in the entry's note.

          Pure: integers only. Weight is in thousandths of its unit,
          money in paise.
======================================
*/
import { parseScaled } from "./money.ts";

export const CROP_TAG_PREFIX = "crop:";
export const cropTag = (id: string) => `${CROP_TAG_PREFIX}${id}`;
/** The tags every entry of a crop carries: the business book and the crop. */
export const cropTags = (id: string): string[] => ["book:shop", cropTag(id)];

export const SEASONS = ["kharif", "rabi", "zaid", "year"] as const;
export type Season = (typeof SEASONS)[number];
export const AREA_UNITS = ["bigha", "acre", "katha", "hectare"] as const;
export type AreaUnit = (typeof AREA_UNITS)[number];
export const WEIGHT_UNITS = ["quintal", "kg"] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

export const SALE_CATEGORY = "Farming / Crop sale";
export const COST_PARENT = "Farming";

/** What a crop's money goes on. Each is a seeded category ("Farming / <name>") and, on a credit purchase, a tag (cost:<key>). */
export const COST_KINDS = [
    { key: "seeds", category: "Seeds & plants" },
    { key: "fertiliser", category: "Fertiliser & manure" },
    { key: "pesticide", category: "Pesticide & spray" },
    { key: "labour", category: "Farm labour" },
    { key: "water", category: "Water & diesel" },
    { key: "tractor", category: "Tractor & machine hire" },
    { key: "rent", category: "Land rent" },
    { key: "mandi", category: "Mandi & transport" },
] as const;
export type CostKey = (typeof COST_KINDS)[number]["key"];
export const COST_TAG_PREFIX = "cost:";
export const costCategoryOf = (key: CostKey): string => `${COST_PARENT} / ${COST_KINDS.find((k) => k.key === key)?.category ?? ""}`;

export interface Crop {
    id: string;
    name: string;
    season: Season;
    /** The year it was sown. */
    year: number;
    /** Land under it, as typed ("2.5"); empty when not given. */
    area: string;
    areaUnit: AreaUnit;
    status: "growing" | "done";
    createdAt: string;
    updatedAt: string;
}

const isSeason = (v: unknown): v is Season => (SEASONS as readonly unknown[]).includes(v);
const isAreaUnit = (v: unknown): v is AreaUnit => (AREA_UNITS as readonly unknown[]).includes(v);

export function parseCrops(raw: unknown): Crop[] {
    const list = (raw as { crops?: unknown } | null)?.crops;
    const out: Crop[] = [];
    for (const item of Array.isArray(list) ? list : []) {
        const c = item as Partial<Crop> | null;
        if (!c || typeof c.id !== "string" || !c.id || typeof c.name !== "string" || !c.name.trim() || out.some((x) => x.id === c.id)) { continue; }
        out.push({
            id: c.id, name: c.name.trim(), season: isSeason(c.season) ? c.season : "year",
            year: Number.isInteger(c.year) && (c.year as number) > 2000 ? (c.year as number) : new Date().getFullYear(),
            area: typeof c.area === "string" ? c.area : "", areaUnit: isAreaUnit(c.areaUnit) ? c.areaUnit : "bigha",
            status: c.status === "done" ? "done" : "growing",
            createdAt: typeof c.createdAt === "string" ? c.createdAt : "", updatedAt: typeof c.updatedAt === "string" ? c.updatedAt : "",
        });
    }
    return out;
}

export interface CropDraft { name: string; season: Season; area: string; areaUnit: AreaUnit }
export type CropProblem = "name" | "area";

/** Area in thousandths of its unit; null when not typed or not a positive number. */
export function areaX1000(text: string): number | null {
    const t = text.replace(/,/g, "").trim();
    if (t === "") { return null; }
    const v = parseScaled(t, 3);
    return v === null || v <= 0 ? null : v;
}

export function cropProblem(d: CropDraft): CropProblem | null {
    if (!d.name.trim()) { return "name"; }
    if (d.area.trim() !== "" && areaX1000(d.area) === null) { return "area"; }
    return null;
}

export function cropFrom(d: CropDraft, id: string, now: string, year: number, previous?: Crop): Crop {
    return {
        id, name: d.name.trim(), season: d.season, year: previous?.year ?? year, area: d.area.replace(/,/g, "").trim(), areaUnit: d.areaUnit,
        status: previous?.status ?? "growing", createdAt: previous?.createdAt || now, updatedAt: now,
    };
}

/** The season a sowing made today most likely belongs to: kharif from June, rabi from October, zaid from March. */
export function seasonOn(date: string): Season {
    const month = Number(date.slice(5, 7));
    return month >= 6 && month <= 9 ? "kharif" : month >= 10 || month <= 2 ? "rabi" : "zaid";
}

export function cropOf(tags: string | string[] | null | undefined): string | null {
    if (!tags) { return null; }
    const list = Array.isArray(tags) ? tags : tags.split(",");
    const tag = list.map((t) => t.trim()).find((t) => t.startsWith(CROP_TAG_PREFIX));
    return tag ? tag.slice(CROP_TAG_PREFIX.length) : null;
}

/* ---------------- the mandi sale ---------------- */

export interface SaleDraft { weight: string; unit: WeightUnit; rate: string; cut: string }
export type SaleProblem = "weight" | "rate" | "cut" | "cutTooBig";
export interface SaleMath { weightX1000: number; unit: WeightUnit; ratePaise: number; grossPaise: number; cutPaise: number; netPaise: number }

/** Weight x rate, less the mandi's cut. An empty cut is no cut. */
export function saleMath(d: SaleDraft): SaleMath | { problem: SaleProblem } {
    const weight = parseScaled(d.weight.replace(/,/g, "").trim(), 3);
    if (weight === null || weight <= 0) { return { problem: "weight" }; }
    const rate = parseScaled(d.rate.replace(/,/g, "").trim(), 2);
    if (rate === null || rate <= 0) { return { problem: "rate" }; }
    const cutText = d.cut.replace(/,/g, "").trim();
    const cut = cutText === "" ? 0 : parseScaled(cutText, 2);
    if (cut === null || cut < 0) { return { problem: "cut" }; }
    const grossPaise = Math.round((weight * rate) / 1000);
    if (grossPaise <= 0) { return { problem: "rate" }; }
    if (cut >= grossPaise) { return { problem: "cutTooBig" }; }
    return { weightX1000: weight, unit: d.unit, ratePaise: rate, grossPaise, cutPaise: cut, netPaise: grossPaise - cut };
}

const plain = (paise: number): string => {
    const rupees = Math.floor(paise / 100);
    const rest = paise % 100;
    return rest === 0 ? String(rupees) : `${rupees}.${String(rest).padStart(2, "0")}`;
};
const weightText = (x1000: number): string => String(x1000 / 1000);

/** The note on the entry, so the parchi can be read back later. English on purpose: statements print it. */
export function saleNote(cropName: string, m: SaleMath): string {
    const base = `${cropName}: ${weightText(m.weightX1000)} ${m.unit === "kg" ? "kg" : "qtl"} x Rs ${plain(m.ratePaise)} = Rs ${plain(m.grossPaise)}`;
    return m.cutPaise > 0 ? `${base}; mandi cut Rs ${plain(m.cutPaise)}` : base;
}

/* ---------------- did the crop make money ---------------- */

export interface CropRow { type: string; amount: number; accountId: string | null; tags: string | null; categoryName?: string | null }

export interface CropMoney {
    /** Sold: money in hand plus what a buyer still owes. */
    soldPaise: number;
    receivedPaise: number;
    toComePaise: number;
    /** Everything the crop cost: paid, plus bought on udhaar. */
    costPaise: number;
    paidPaise: number;
    /** Bought on udhaar (seed, khaad from the dealer): owed, so already a cost. */
    onUdhaarPaise: number;
    profitPaise: number;
}

/**
 * A crop's money from the entries that carry its tag. Only four kinds
 * count: an income (sold, money in hand), a sale on udhaar (a "lend"
 * with no account), an expense, and a purchase on udhaar (a "borrow"
 * with no account). A loan taken or a payment of old dues is money
 * moving, not the crop earning or costing, so it is left out.
 */
export function cropMoney(cropId: string, rows: readonly CropRow[]): CropMoney {
    const m: CropMoney = { soldPaise: 0, receivedPaise: 0, toComePaise: 0, costPaise: 0, paidPaise: 0, onUdhaarPaise: 0, profitPaise: 0 };
    for (const row of rows) {
        if (cropOf(row.tags) !== cropId) { continue; }
        const amount = Number(row.amount) || 0;
        if (row.type === "income") { m.receivedPaise += amount; }
        else if (row.type === "lend" && !row.accountId) { m.toComePaise += amount; }
        else if (row.type === "expense") { m.paidPaise += amount; }
        else if (row.type === "borrow" && !row.accountId) { m.onUdhaarPaise += amount; }
    }
    m.soldPaise = m.receivedPaise + m.toComePaise;
    m.costPaise = m.paidPaise + m.onUdhaarPaise;
    m.profitPaise = m.soldPaise - m.costPaise;
    return m;
}

/** Profit (or cost) for one unit of land, in paise; null when the land was not given. */
export function perArea(paise: number, area: string): number | null {
    const a = areaX1000(area);
    return a === null ? null : Math.round((paise * 1000) / a);
}

export interface CostLine { name: string; paise: number }

/** Where the money went: spending by kind (seed, khaad, labour...), largest first. */
export function costLines(rows: readonly CropRow[]): CostLine[] {
    const by = new Map<string, number>();
    for (const row of rows) {
        const onUdhaar = row.type === "borrow" && !row.accountId;
        if (row.type !== "expense" && !onUdhaar) { continue; }
        const key = (row.tags ?? "").split(",").map((t) => t.trim()).find((t) => t.startsWith(COST_TAG_PREFIX))?.slice(COST_TAG_PREFIX.length);
        const tagged = COST_KINDS.find((k) => k.key === key)?.category;
        const full = tagged ?? (row.categoryName?.trim() || "Other");
        const name = full.includes(" / ") ? full.slice(full.indexOf(" / ") + 3) : full;
        by.set(name, (by.get(name) ?? 0) + (Number(row.amount) || 0));
    }
    return [...by.entries()].map(([name, paise]) => ({ name, paise })).sort((a, b) => b.paise - a.paise || a.name.localeCompare(b.name));
}

export interface CreditCostEvent { type: "borrow"; amount: number; borrowLendId: string; note: string; tags: string[] }

/** Seed or khaad taken on udhaar for a crop: the dealer's credit, no money moved, and already a cost of the crop. */
export function creditCostEvent(crop: Pick<Crop, "id" | "name">, key: CostKey, amountPaise: number, supplierId: string): CreditCostEvent {
    const kind = COST_KINDS.find((k) => k.key === key)?.category ?? "";
    return { type: "borrow", amount: amountPaise, borrowLendId: supplierId, note: `${kind} on udhaar - ${crop.name}`, tags: [...cropTags(crop.id), `${COST_TAG_PREFIX}${key}`] };
}

/** Growing crops first, then the newest. */
export function orderCrops(crops: readonly Crop[]): Crop[] {
    return [...crops].sort((a, b) => (a.status === b.status ? b.createdAt.localeCompare(a.createdAt) : a.status === "growing" ? -1 : 1));
}
