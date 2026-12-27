/*
======================================
AQVIK PERSONAL OS - Mobile
Module : Tools
File : features/tools/lib/stock.ts
Purpose : Light stock, as the research asked: not a full inventory on
          day one (a kirana keeps 500 to 1,000+ items), only the items
          the owner chooses to watch - how many are left, when it is low,
          and "kal kya mangwana hai" as a list to WhatsApp to a supplier.

          Stock rides on "Mera saman" (saved items). A bill made in the
          app takes its quantity out of stock; the owner adds a delivery
          or corrects a count with + and -.

          Quantities are thousandths of the item's unit, like every bill.
Version : 1.0
======================================
*/
import { formatScaled, parseScaled } from "./money.ts";
import { productKey, type SavedProduct } from "./small.ts";

export const qtyOf = (text: string | undefined): number | null =>
    text === undefined || text.trim() === "" ? null : parseScaled(text, 3);

export const isTracked = (p: SavedProduct) => qtyOf(p.stock) !== null;

/** Low when stock is at or below its minimum (a tracked item with no minimum is low at zero). */
export function isLow(p: SavedProduct): boolean {
    const stock = qtyOf(p.stock);
    if (stock === null) { return false; }
    const min = qtyOf(p.minStock) ?? 0;
    return stock <= min;
}

const text = (thousandths: number) => formatScaled(Math.max(0, thousandths), 3);

/** Take what went on a bill out of stock - same name, same unit, tracked items only. Never below zero. */
export function withSold(list: readonly SavedProduct[], lines: readonly { description: string; details?: string; quantity?: string; unit?: string }[]): SavedProduct[] {
    const sold = new Map<string, number>();
    for (const line of lines) {
        const qty = qtyOf(line.quantity);
        if (qty === null || qty <= 0) { continue; }
        const key = `${productKey(line.description, line.details ?? "")}#${line.unit ?? ""}`;
        sold.set(key, (sold.get(key) ?? 0) + qty);
    }
    if (sold.size === 0) { return [...list]; }
    return list.map((p) => {
        const stock = qtyOf(p.stock);
        const qty = sold.get(`${productKey(p.name, p.details)}#${p.unit}`);
        return stock === null || !qty ? p : { ...p, stock: text(stock - qty) };
    });
}

/** Add (delivery) or remove (sold, spoilt) a quantity by hand. Starts tracking an untracked item. */
export function withAdjusted(list: readonly SavedProduct[], id: string, deltaThousandths: number): SavedProduct[] {
    return list.map((p) => (p.id === id ? { ...p, stock: text((qtyOf(p.stock) ?? 0) + deltaThousandths) } : p));
}

export function withStockSet(list: readonly SavedProduct[], id: string, stock: string, minStock: string): SavedProduct[] {
    return list.map((p) => (p.id === id ? { ...p, stock: stock.trim() || undefined, minStock: minStock.trim() || undefined } : p));
}

/** S101: the price the shop sells at, as the customer pays it (GST inside). Empty leaves the saved price as it is; null when it is not a price. */
export function withSellRate(list: readonly SavedProduct[], id: string, rate: string): SavedProduct[] | null {
    const typed = rate.replace(/,/g, "").trim();
    if (typed === "") { return [...list]; }
    if (parseScaled(typed, 2) === null) { return null; }
    return list.map((p) => (p.id === id && p.rate !== typed ? { ...p, rate: typed, pricing: "rate", taxIn: true } : p));
}

export interface ReorderItem { product: SavedProduct; suggest: string }

/**
 * Low items with a quantity to order: up to twice the minimum, so the
 * shop is not back to low tomorrow. An item with no minimum gets none.
 */
export function reorderList(list: readonly SavedProduct[]): ReorderItem[] {
    return list.filter(isLow)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => {
            const min = qtyOf(p.minStock) ?? 0;
            const stock = Math.max(0, qtyOf(p.stock) ?? 0);
            return { product: p, suggest: min > 0 ? text(2 * min - stock) : "" };
        });
}

export interface ReorderWords { header: (shop: string) => string; footer: string }

/** The order as a WhatsApp message: one line per item, "Sugar - 20 KGS". */
export function reorderText(words: ReorderWords, shop: string, items: readonly ReorderItem[]): string {
    const lines = items.map(({ product, suggest }) => {
        const name = product.details ? `${product.name} (${product.details})` : product.name;
        return suggest ? `- ${name}: ${suggest} ${product.unit}` : `- ${name}`;
    });
    return [words.header(shop.trim()), ...lines, words.footer].join("\n");
}
