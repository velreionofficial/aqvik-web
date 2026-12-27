/*
======================================
AQVIK PERSONAL OS - Mobile
Module : Purchases
File : features/purchases/purchase.ts
Purpose : S54: maal aaya. A purchase from a supplier in one form: the
          supplier's bill number, the items with quantity, rate and GST,
          and how it was paid - cash, UPI/bank, or udhaar in the
          supplier's khata. Saving it:
            - puts the items in stock (and starts tracking a new item),
            - remembers each item's cost, which is what profit is made of,
            - writes the money: an expense for cash/UPI, or the supplier's
              credit purchase for udhaar,
            - keeps the GST paid as input tax for the month's GST summary.
          Pure; storage lives in purchaseStore.ts.
Version : 1.0
======================================
*/
import { withBook } from "./small.ts";
import { formatScaled, mulDivRound, parseScaled } from "./money.ts";
import { productKey, type SavedProduct } from "./small.ts";
import { qtyOf } from "./stock.ts";
import { unitCode } from "./units.ts";

export const PURCHASE_TAG_PREFIX = "pur:";
export const purchaseTag = (id: string) => `${PURCHASE_TAG_PREFIX}${id}`;
export const PURCHASE_CATEGORY = "Shop expenses / Stock purchase";
/** GST 2.0 (from 22 Sep 2025): 0, 5, 18 and 40, plus 3% (gold, silver) and 0.25% (rough stones). Old 12%/28% purchases still read and total right. */
export const GST_RATES: readonly number[] = [0, 5, 18, 40, 3, 0.25];

export type PurchaseMode = "cash" | "upi" | "udhaar" | "none";

export interface PurchaseLine {
    name: string;
    /** S101: the size or variant of the saved item picked ("100 g"), so the right one gains the stock. */
    details?: string;
    /** S101: what the shop sells one unit at, in rupees as typed. Empty = leave the saved price alone. */
    sellRate?: string;
    unit: string;
    /** Quantity as typed (up to 3 decimals). */
    quantity: string;
    /** Rate per unit in rupees, before GST, as typed. */
    rate: string;
    /** GST percent. */
    gstRate: number;
}

export interface Purchase {
    id: string;
    /** "P-0004": counts up per profile. */
    number: string;
    /** yyyy-mm-dd */
    date: string;
    supplierId: string;
    supplierName: string;
    /** The supplier's own bill number, for matching their GST filing. */
    billNumber: string;
    /** The supplier's GSTIN, optional: input tax can be claimed only on a registered supplier's bill. */
    supplierGstin: string;
    lines: PurchaseLine[];
    mode: PurchaseMode;
    /** Paise. */
    taxablePaise: number;
    gstPaise: number;
    totalPaise: number;
    eventId?: string;
    createdAt: string;
    updatedAt: string;
}

export interface PurchaseDraft {
    date: string; supplierId: string; supplierName: string; billNumber: string; supplierGstin: string;
    lines: PurchaseLine[]; mode: PurchaseMode; accountId: string;
    /** S108: only what the bill came to, in rupees as typed; the items, and so the stock, are left out. Missing = by items. */
    amountOnly?: string;
}

export const blankPurchaseLine = (): PurchaseLine => ({ name: "", unit: "PCS", quantity: "", rate: "", gstRate: 0 });
export const purchaseNumber = (seq: number) => `P-${String(Math.max(1, seq)).padStart(4, "0")}`;

/** One line's taxable value and GST, in paise. Null when quantity or rate cannot be read. */
export function lineMoney(line: PurchaseLine): { taxablePaise: number; gstPaise: number } | null {
    const qty = parseScaled(line.quantity, 3);
    const rate = parseScaled(line.rate, 2);
    if (qty === null || rate === null || qty <= 0 || rate < 0) { return null; }
    // qty is thousandths, rate is paise: paise = qty x rate / 1000, half-up.
    const taxablePaise = mulDivRound(qty, rate, 1000);
    const gstPaise = Math.round((taxablePaise * line.gstRate) / 100);
    return { taxablePaise, gstPaise };
}

const filled = (line: PurchaseLine) => line.name.trim() !== "" || line.quantity.trim() !== "" || line.rate.trim() !== "";

export function purchaseTotals(lines: readonly PurchaseLine[]): { taxablePaise: number; gstPaise: number; totalPaise: number } {
    let taxablePaise = 0, gstPaise = 0;
    for (const line of lines.filter(filled)) {
        const m = lineMoney(line);
        if (m) { taxablePaise += m.taxablePaise; gstPaise += m.gstPaise; }
    }
    return { taxablePaise, gstPaise, totalPaise: taxablePaise + gstPaise };
}

/** What the whole purchase comes to, by its items or by the amount alone. */
export function draftTotals(draft: Pick<PurchaseDraft, "lines" | "amountOnly">): ReturnType<typeof purchaseTotals> {
    if (draft.amountOnly === undefined) { return purchaseTotals(draft.lines); }
    const paise = parseScaled(draft.amountOnly.replace(/,/g, "").trim(), 2) ?? 0;
    return { taxablePaise: paise, gstPaise: 0, totalPaise: paise };
}

export type PurchaseProblem = "amount" | "supplier" | "lines" | "line" | "account" | "date";

export function purchaseProblem(draft: PurchaseDraft): PurchaseProblem | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) { return "date"; }
    const lines = draft.lines.filter(filled);
    if (draft.amountOnly !== undefined) { if (draftTotals(draft).totalPaise <= 0) { return "amount"; } }
    else if (lines.length === 0) { return "lines"; }
    if (draft.amountOnly === undefined && lines.some((l) => !l.name.trim() || !lineMoney(l) || ((l.sellRate ?? "").trim() !== "" && parseScaled(l.sellRate ?? "", 2) === null))) { return "line"; }
    if (draft.mode === "udhaar" && !draft.supplierId) { return "supplier"; }
    if ((draft.mode === "cash" || draft.mode === "upi") && !draft.accountId) { return "account"; }
    return null;
}

export interface PurchaseEvent {
    type: "expense" | "borrow";
    amount: number;
    accountId?: string;
    borrowLendId?: string;
    note: string;
    tags: string[];
}

/** The money a purchase writes: an expense from the account, the supplier's credit purchase, or nothing. */
export function planPurchaseEvent(draft: PurchaseDraft, purchase: Pick<Purchase, "id" | "number" | "totalPaise">): PurchaseEvent | null {
    if (draft.mode === "none" || purchase.totalPaise <= 0) { return null; }
    const supplier = draft.supplierName.trim();
    const note = `Purchase ${purchase.number}${draft.billNumber.trim() ? ` (bill ${draft.billNumber.trim()})` : ""}${supplier ? ` - ${supplier}` : ""}`;
    const tags = [...(withBook(undefined, "shop") ?? []), purchaseTag(purchase.id)];
    if (draft.mode === "udhaar") {
        return { type: "borrow", amount: purchase.totalPaise, borrowLendId: draft.supplierId, note, tags };
    }
    return { type: "expense", amount: purchase.totalPaise, accountId: draft.accountId, note, tags };
}

/**
 * S101: which saved item a purchase line is. The line knew only a name, so buying "Parle-G" when the shop
 * keeps "Parle-G 100 g" made a second "Parle-G", and the stock was split between the two. In order:
 * the same name and size; else, when no size was said, the only item of that name in that unit.
 * Two sizes and none said is not guessed: it becomes its own item, as before.
 */
export function purchasedIndex(list: readonly SavedProduct[], line: Pick<PurchaseLine, "name" | "details" | "unit">): number {
    const sameUnit = (p: SavedProduct) => !p.unit || unitCode(p.unit) === unitCode(line.unit);
    const exact = list.findIndex((p) => productKey(p.name, p.details) === productKey(line.name, line.details ?? "") && sameUnit(p));
    if (exact >= 0 || (line.details ?? "").trim() !== "") { return exact; }
    const named = list.map((p, i) => ({ p, i })).filter(({ p }) => productKey(p.name, "") === productKey(line.name, "") && sameUnit(p));
    return named.length === 1 ? (named[0] as { i: number }).i : -1;
}

/**
 * The items into stock, with their latest cost. A tracked item gains the
 * quantity; an item not tracked yet starts at it; an item not saved yet is
 * added to "Mera saman" with its stock and cost.
 */
export function withPurchased(list: readonly SavedProduct[], lines: readonly PurchaseLine[], now: Date = new Date()): SavedProduct[] {
    let out = [...list];
    for (const line of lines.filter(filled)) {
        const qty = qtyOf(line.quantity);
        if (qty === null || qty <= 0 || !line.name.trim()) { continue; }
        const cost = line.rate.replace(/,/g, "").trim();
        const sell = (line.sellRate ?? "").replace(/,/g, "").trim();
        const index = purchasedIndex(out, line);
        if (index >= 0) {
            const p = out[index] as SavedProduct;
            out[index] = { ...p, stock: formatScaled((qtyOf(p.stock) ?? 0) + qty, 3), ...(cost ? { cost, costGst: String(line.gstRate) } : {}), ...(sell && sell !== p.rate ? { rate: sell, pricing: "rate" as const, taxIn: true } : {}), updatedAt: now.toISOString() };
        } else {
            out = [{
                id: `p${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
                name: line.name.trim(), details: (line.details ?? "").trim(), kind: "goods", category: "", hsn: "", unit: unitCode(line.unit), pricing: "rate", rate: sell,
                gstRate: String(line.gstRate), customRate: "", uses: 0, stock: formatScaled(qty, 3), cost, costGst: String(line.gstRate), ...(sell ? { taxIn: true } : {}), updatedAt: now.toISOString(),
            } as SavedProduct, ...out];
        }
    }
    return out;
}

/** The exact reverse of withPurchased's stock change, for deleting a purchase (cost is left as it is). */
export function withUnpurchased(list: readonly SavedProduct[], lines: readonly PurchaseLine[]): SavedProduct[] {
    const back = new Map<number, number>();
    for (const line of lines.filter(filled)) {
        const qty = qtyOf(line.quantity);
        const index = purchasedIndex(list, line);
        if (qty !== null && qty > 0 && index >= 0) { back.set(index, (back.get(index) ?? 0) + qty); }
    }
    return list.map((p, i) => {
        const qty = back.get(i);
        const stock = qtyOf(p.stock);
        return qty && stock !== null ? { ...p, stock: formatScaled(Math.max(0, stock - qty), 3) } : p;
    });
}

export function parsePurchases(raw: unknown): Purchase[] {
    if (!Array.isArray(raw)) { return []; }
    return (raw as Array<Partial<Purchase>>).filter((p) => p && typeof p.id === "string" && typeof p.date === "string" && Array.isArray(p.lines)).map((p) => ({
        id: p.id as string, number: p.number ?? "", date: p.date as string, supplierId: p.supplierId ?? "", supplierName: p.supplierName ?? "",
        billNumber: p.billNumber ?? "", supplierGstin: p.supplierGstin ?? "", lines: (p.lines as PurchaseLine[]).map((l) => ({
            name: String(l?.name ?? ""), ...(l?.details ? { details: String(l.details) } : {}), unit: String(l?.unit ?? ""), quantity: String(l?.quantity ?? ""), rate: String(l?.rate ?? ""), gstRate: Number(l?.gstRate) || 0,
        })),
        mode: p.mode === "cash" || p.mode === "upi" || p.mode === "udhaar" ? p.mode : "none",
        taxablePaise: Number(p.taxablePaise) || 0, gstPaise: Number(p.gstPaise) || 0, totalPaise: Number(p.totalPaise) || 0,
        ...(typeof p.eventId === "string" ? { eventId: p.eventId } : {}),
        createdAt: p.createdAt ?? "", updatedAt: p.updatedAt ?? "",
    }));
}
