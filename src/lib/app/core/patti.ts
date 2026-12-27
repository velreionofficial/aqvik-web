/*
======================================
AQVIK PERSONAL OS - Mobile
Module : Aadhat (commission agent)
File : features/aadhat/patti.ts
Purpose : S91. An aadhatiya sells a farmer's produce to a buyer and
          keeps a commission. The paper is the SALE PATTI: the lot by
          weight and rate, what is cut from the farmer (commission,
          hamali, tulai, freight he was advanced), what is added for
          the buyer (commission where the buyer pays it, mandi fee),
          and so the two figures that matter:

            the farmer is to get   = lot's price - what is cut
            the buyer is to pay    = lot's price + what is added

          Rates differ by mandi and by crop, so every figure is typed;
          the last percentages are remembered.

          In the khata a patti is two entries and no cash: the buyer
          owes (a sale on credit) and the farmer is owed (a purchase on
          credit). The agent's earning is the difference, which is
          exactly what the profit report then shows.

          Pure: weight in thousandths, money in paise.
======================================
*/
import { mulDivRound, parseScaled } from "./money.ts";

export const PATTI_TAG_PREFIX = "patti:";
export const pattiTag = (id: string) => `${PATTI_TAG_PREFIX}${id}`;
export const PATTIS_FILE = "pattis.json";
/** The spending group a farmer's payable shows under in the profit report. */
export const FARMER_GROUP = "Farmers' payment";

export const PATTI_UNITS = ["quintal", "kg", "nag"] as const;
export type PattiUnit = (typeof PATTI_UNITS)[number];

export interface PattiLine { id: string; item: string; weight: string; unit: PattiUnit; rate: string }

export interface PattiDraft {
    date: string;
    farmerId: string; farmerName: string;
    buyerId: string; buyerName: string;
    lines: PattiLine[];
    /** Cut from the farmer. */
    commissionPercent: string; hamali: string; tulai: string; freight: string; otherLess: string;
    /** Added for the buyer. */
    buyerCommissionPercent: string; mandiFee: string; buyerOther: string;
    note: string;
}

export interface Patti extends PattiDraft {
    id: string;
    /** "P-0012": counts up per profile. */
    number: string;
    grossPaise: number; farmerNetPaise: number; buyerTotalPaise: number;
    status: "posted" | "cancelled";
    createdAt: string; updatedAt: string;
}

export interface PattisFile { pattis: Patti[]; next: number; lastCommission: string; lastBuyerCommission: string }
export const EMPTY_PATTIS: PattisFile = { pattis: [], next: 1, lastCommission: "", lastBuyerCommission: "" };

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const paise = (v: unknown): number => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function parsePattis(raw: unknown): PattisFile {
    const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const pattis: Patti[] = [];
    for (const item of Array.isArray(v.pattis) ? v.pattis : []) {
        const p = item as Record<string, unknown> | null;
        if (!p || !str(p.id) || !DAY.test(str(p.date)) || !str(p.farmerId) || !str(p.buyerId) || pattis.some((x) => x.id === p.id)) { continue; }
        const lines: PattiLine[] = (Array.isArray(p.lines) ? p.lines : []).map((l: Record<string, unknown>, i: number) => ({
            id: str(l?.id) || `l${i}`, item: str(l?.item), weight: str(l?.weight), unit: (PATTI_UNITS as readonly string[]).includes(str(l?.unit)) ? (str(l?.unit) as PattiUnit) : "quintal", rate: str(l?.rate),
        }));
        pattis.push({
            id: str(p.id), number: str(p.number), date: str(p.date), farmerId: str(p.farmerId), farmerName: str(p.farmerName), buyerId: str(p.buyerId), buyerName: str(p.buyerName), lines,
            commissionPercent: str(p.commissionPercent), hamali: str(p.hamali), tulai: str(p.tulai), freight: str(p.freight), otherLess: str(p.otherLess),
            buyerCommissionPercent: str(p.buyerCommissionPercent), mandiFee: str(p.mandiFee), buyerOther: str(p.buyerOther), note: str(p.note),
            grossPaise: paise(p.grossPaise), farmerNetPaise: paise(p.farmerNetPaise), buyerTotalPaise: paise(p.buyerTotalPaise),
            status: p.status === "cancelled" ? "cancelled" : "posted", createdAt: str(p.createdAt), updatedAt: str(p.updatedAt),
        });
    }
    const highest = pattis.reduce((n, p) => Math.max(n, Number(p.number.replace(/\D/g, "")) || 0), 0);
    return {
        pattis, next: Number.isInteger(v.next) && (v.next as number) > highest ? (v.next as number) : highest + 1,
        lastCommission: str(v.lastCommission), lastBuyerCommission: str(v.lastBuyerCommission),
    };
}

export const pattiNumber = (n: number): string => `P-${String(n).padStart(4, "0")}`;

const num = (text: string, places: number): number | null => {
    const t = text.replace(/,/g, "").trim();
    return t === "" ? 0 : parseScaled(t, places);
};

export type PattiProblem = "farmer" | "buyer" | "same" | "lines" | "item" | "weight" | "rate" | "commission" | "charges" | "tooMuchCut";

export interface PattiMath {
    lines: Array<{ id: string; amountPaise: number }>;
    grossPaise: number;
    commissionPaise: number;
    /** Everything cut from the farmer, commission included. */
    lessPaise: number;
    farmerNetPaise: number;
    buyerCommissionPaise: number;
    /** Everything added for the buyer. */
    addPaise: number;
    buyerTotalPaise: number;
    /** What the agent keeps before paying out hamali and the mandi's fee: buyer's total less the farmer's. */
    earningPaise: number;
}

export function pattiMath(d: PattiDraft): PattiMath | { problem: PattiProblem; index?: number } {
    if (!d.farmerId) { return { problem: "farmer" }; }
    if (!d.buyerId) { return { problem: "buyer" }; }
    if (d.farmerId === d.buyerId) { return { problem: "same" }; }
    if (d.lines.length === 0) { return { problem: "lines" }; }
    const lines: PattiMath["lines"] = [];
    for (let i = 0; i < d.lines.length; i += 1) {
        const l = d.lines[i] as PattiLine;
        if (!l.item.trim()) { return { problem: "item", index: i }; }
        const weight = num(l.weight, 3);
        if (weight === null || weight <= 0) { return { problem: "weight", index: i }; }
        const rate = num(l.rate, 2);
        if (rate === null || rate <= 0) { return { problem: "rate", index: i }; }
        lines.push({ id: l.id, amountPaise: mulDivRound(weight, rate, 1000) });
    }
    const grossPaise = lines.reduce((s, l) => s + l.amountPaise, 0);
    const commission = num(d.commissionPercent, 2);
    const buyerCommission = num(d.buyerCommissionPercent, 2);
    if (commission === null || commission < 0 || commission > 100_00 || buyerCommission === null || buyerCommission < 0 || buyerCommission > 100_00) { return { problem: "commission" }; }
    const fixed = [d.hamali, d.tulai, d.freight, d.otherLess, d.mandiFee, d.buyerOther].map((t) => num(t, 2));
    if (fixed.some((v) => v === null || v < 0)) { return { problem: "charges" }; }
    const [hamali, tulai, freight, otherLess, mandiFee, buyerOther] = fixed as [number, number, number, number, number, number];
    const commissionPaise = mulDivRound(grossPaise, commission, 100_00);
    const lessPaise = commissionPaise + hamali + tulai + freight + otherLess;
    if (lessPaise > grossPaise) { return { problem: "tooMuchCut" }; }
    const buyerCommissionPaise = mulDivRound(grossPaise, buyerCommission, 100_00);
    const addPaise = buyerCommissionPaise + mandiFee + buyerOther;
    const farmerNetPaise = grossPaise - lessPaise;
    const buyerTotalPaise = grossPaise + addPaise;
    return { lines, grossPaise, commissionPaise, lessPaise, farmerNetPaise, buyerCommissionPaise, addPaise, buyerTotalPaise, earningPaise: buyerTotalPaise - farmerNetPaise };
}

export function pattiFrom(d: PattiDraft, m: PattiMath, id: string, number: string, now: string): Patti {
    return {
        ...d, farmerName: d.farmerName.trim(), buyerName: d.buyerName.trim(), note: d.note.trim(), id, number,
        grossPaise: m.grossPaise, farmerNetPaise: m.farmerNetPaise, buyerTotalPaise: m.buyerTotalPaise, status: "posted", createdAt: now, updatedAt: now,
    };
}

export function withPatti(file: PattisFile, patti: Patti): PattisFile {
    const isNew = !file.pattis.some((p) => p.id === patti.id);
    return {
        ...file, pattis: isNew ? [...file.pattis, patti] : file.pattis.map((p) => (p.id === patti.id ? patti : p)), next: isNew ? file.next + 1 : file.next,
        lastCommission: isNew ? patti.commissionPercent : file.lastCommission, lastBuyerCommission: isNew ? patti.buyerCommissionPercent : file.lastBuyerCommission,
    };
}

/* ---------------- the khata ---------------- */

export interface PattiEvent { type: "lend" | "borrow"; amount: number; borrowLendId: string; note: string; tags: string[] }

/** The buyer owes the lot's price and what was added: a sale on credit. */
export function buyerEvent(p: Patti): PattiEvent | null {
    if (p.buyerTotalPaise <= 0) { return null; }
    return { type: "lend", amount: p.buyerTotalPaise, borrowLendId: p.buyerId, note: `Patti ${p.number} - ${p.farmerName}`, tags: ["book:shop", `cust:${p.buyerId}`, pattiTag(p.id)] };
}

/** The farmer is owed the lot's price less what was cut: a purchase on credit, paid from his page. */
export function farmerEvent(p: Patti): PattiEvent | null {
    if (p.farmerNetPaise <= 0) { return null; }
    return { type: "borrow", amount: p.farmerNetPaise, borrowLendId: p.farmerId, note: `Patti ${p.number} - ${p.buyerName}`, tags: ["book:shop", pattiTag(p.id)] };
}

export const eventKey = (pattiId: string, side: "buyer" | "farmer"): string => `patti:${pattiId}:${side}`;

/* ---------------- the day and the month ---------------- */

export interface PattiTotals { count: number; grossPaise: number; earningPaise: number; farmerNetPaise: number; buyerTotalPaise: number }

/** Live pattis whose date starts with `prefix` ("2026-12" for the month, "2026-12-23" for the day). */
export function pattiTotals(pattis: readonly Patti[], prefix: string): PattiTotals {
    const live = pattis.filter((p) => p.status === "posted" && p.date.startsWith(prefix));
    const sum = (pick: (p: Patti) => number) => live.reduce((s, p) => s + pick(p), 0);
    return { count: live.length, grossPaise: sum((p) => p.grossPaise), farmerNetPaise: sum((p) => p.farmerNetPaise), buyerTotalPaise: sum((p) => p.buyerTotalPaise), earningPaise: sum((p) => p.buyerTotalPaise - p.farmerNetPaise) };
}

export const orderPattis = (pattis: readonly Patti[]): Patti[] => [...pattis].sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
