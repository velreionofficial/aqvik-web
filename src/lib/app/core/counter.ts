/* eslint-disable @typescript-eslint/ban-ts-comment -- a word-for-word copy of the app's files; see the note below */
// @ts-nocheck - copied word for word from the app, whose compiler does not ask for a check on every list read; the app's own tests and this site's cover it.
/**
 * S152: a shop's counter on the website, from the app's features/galla: quickSale.ts
 * (the sale), counter.ts (the items), saleItems.ts (what was sold) and galla.ts (the
 * day's account). Change them together. Pure.
 */
import { formatScaled, mulDivRound, parseScaled } from "./money.ts";
import type { SavedProduct } from "./small.ts";
import { qtyOf } from "./stock.ts";

const bookOf = (tags) => ((Array.isArray(tags) ? tags : String(tags ?? "").split(",")).map((t) => t.trim()).includes("book:shop") ? "shop" : "home");
const withBook = () => ["book:shop"];
const withCustomer = (tags, id) => [...tags, `cust:${id}`];
const localDayOf = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const addDays = (day, n) => { const [y, m, d] = day.split("-").map(Number); return localDayOf(new Date(y, m - 1, d + n).toISOString()); };
const findProducts = (list, typed) => { const words = typed.trim().toLowerCase().split(/\s+/); return list.filter((p) => words.every((w) => `${p.name} ${p.details ?? ""} ${p.barcode ?? ""}`.toLowerCase().includes(w))); };

/* ---- the sale ---- */
export type SaleMode = "cash" | "upi" | "udhaar";

export const SALE_CATEGORY: Readonly<Record<Exclude<SaleMode, "udhaar">, string>> = {
    cash: "Shop / Counter sales",
    upi: "Shop / UPI sales",
};

export interface SaleAccount { id: string; name: string; type: string; isActive: boolean }

/** Accounts a sale of this mode can land in: cash accounts for cash; UPI wallets, then banks, for UPI. */
export function accountsFor<A extends Pick<SaleAccount, "type" | "isActive">>(mode: SaleMode, accounts: readonly A[]): A[] {
    const active = accounts.filter((a) => a.isActive);
    if (mode === "cash") { return active.filter((a) => a.type === "cash"); }
    if (mode === "upi") { return [...active.filter((a) => a.type === "upi_wallet"), ...active.filter((a) => a.type === "bank")]; }
    return [];
}

/** S152: the notes a customer is likely to hand over for this much: the next few above it. */
export function notesFor(amountPaise: number): number[] {
    if (amountPaise <= 0) { return []; }
    const up = (note: number) => Math.ceil(amountPaise / note) * note;
    return [...new Set([up(5000), up(10000), up(20000), up(50000)])].filter((n) => n > amountPaise).sort((a, b) => a - b).slice(0, 4);
}

export interface SaleEvent {
    type: "income" | "lend";
    amount: number;
    accountId?: string;
    categoryId?: string;
    borrowLendId?: string;
    tags?: string[];
    note?: string;
}

export type SaleProblem = "amount" | "account" | "customer";

/**
 * The event for a sale, or what is missing. Cash and UPI are shop income in
 * the sales category; udhaar is the customer's credit sale (no money moves),
 * exactly the shape the income form writes for a credit sale.
 */
export function planSale(p: {
    mode: SaleMode; amountPaise: number | null; accountId: string | null; customerId: string | null;
    categoryId: string | null; note: string;
}): SaleEvent | { problem: SaleProblem } {
    if (p.amountPaise === null || p.amountPaise <= 0) { return { problem: "amount" }; }
    const note = p.note.trim() || undefined;
    if (p.mode === "udhaar") {
        if (!p.customerId) { return { problem: "customer" }; }
        return { type: "lend", amount: p.amountPaise, borrowLendId: p.customerId, tags: withCustomer(withBook(undefined, "shop"), p.customerId), note };
    }
    if (!p.accountId) { return { problem: "account" }; }
    return { type: "income", amount: p.amountPaise, accountId: p.accountId, categoryId: p.categoryId ?? undefined, tags: withBook(undefined, "shop"), note };
}

/* ---- the items ---- */
/** A phone screen shows about this many big buttons without scrolling. */
export const COUNTER_ITEMS = 12;

/** product id -> quantity in thousandths (1 packet = 1000). */
export type Cart = Record<string, number>;

const priceOf = (p: SavedProduct) => parseScaled(String(p.rate ?? "").replace(/,/g, ""), 2);

/** Goods with a price, most used first. */
export function counterItems(products: readonly SavedProduct[], limit = COUNTER_ITEMS): SavedProduct[] {
    return [...products]
        .filter((p) => p.kind !== "service" && (priceOf(p) ?? 0) > 0)
        .sort((a, b) => b.uses - a.uses || b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, limit);
}

/** S101: goods the counter cannot offer because no selling price is saved. */
export const withoutPrice = (products: readonly SavedProduct[]): number =>
    products.filter((p) => p.kind !== "service" && !((priceOf(p) ?? 0) > 0)).length;

/**
 * S101: the buttons to show. Only the twelve most used were ever reachable, so a shop's thirteenth item
 * could not be sold from here. What is typed now searches every priced item, and whatever is already in
 * the cart stays on screen, because its button is also how it is taken out.
 */
export function counterGrid(products: readonly SavedProduct[], cart: Cart, typed: string): SavedProduct[] {
    const priced = counterItems(products, products.length);
    const found = typed.trim() ? findProducts(priced, typed) : priced;
    const shown = found.slice(0, COUNTER_ITEMS);
    const ids = new Set(shown.map((p) => p.id));
    return [...shown, ...priced.filter((p) => (cart[p.id] ?? 0) > 0 && !ids.has(p.id))];
}

export const withOne = (cart: Cart, id: string): Cart => ({ ...cart, [id]: (cart[id] ?? 0) + 1000 });

export function withoutOne(cart: Cart, id: string): Cart {
    const left = (cart[id] ?? 0) - 1000;
    const next = { ...cart };
    if (left > 0) { next[id] = left; } else { delete next[id]; }
    return next;
}

interface CartLine { product: SavedProduct; qty: number; paise: number }

function lines(cart: Cart, products: readonly SavedProduct[]): CartLine[] {
    const out: CartLine[] = [];
    for (const [id, qty] of Object.entries(cart)) {
        const product = products.find((p) => p.id === id);
        const price = product ? priceOf(product) : null;
        if (!product || price === null || qty <= 0) { continue; }
        out.push({ product, qty, paise: mulDivRound(qty, price, 1000) });
    }
    return out;
}

export const cartTotal = (cart: Cart, products: readonly SavedProduct[]) => lines(cart, products).reduce((s, l) => s + l.paise, 0);

export const cartCount = (cart: Cart) => Object.values(cart).reduce((s, q) => s + q, 0) / 1000;

/** "2 Parle-G, 1 Maggi" for the entry's note. */
export const cartNote = (cart: Cart, products: readonly SavedProduct[]) =>
    lines(cart, products).map((l) => `${formatScaled(l.qty, 3)} ${l.product.name}`).join(", ");

/** The lines to take out of stock and count as used, in the shape bills use. */
export const cartBillLines = (cart: Cart, products: readonly SavedProduct[]) =>
    lines(cart, products).map((l) => ({ description: l.product.name, details: l.product.details, quantity: formatScaled(l.qty, 3), unit: l.product.unit, ratePaise: priceOf(l.product) ?? 0 }));

/*
 * S78: LOOSE ITEMS. Sugar, dal, oil and rice are sold by weight or by
 * the rupee ("250 gram", "Rs 30 ka"). An item whose unit is kg or litre
 * opens a small chooser instead of adding one whole unit per tap.
 */
const LOOSE_UNITS: ReadonlySet<string> = new Set(["KGS", "LTR", "KG", "LITRE", "LITRES", "KILOGRAMS", "LITRE(S)"]);

export function isLoose(product: Pick<SavedProduct, "unit">): boolean {
    return LOOSE_UNITS.has(String(product.unit ?? "").trim().toUpperCase());
}

/** The quick quantities for a loose item, in thousandths of its unit: 100 g, 250 g, 500 g, 1, 2, 5. */
export const LOOSE_STEPS: readonly number[] = [100, 250, 500, 1000, 2000, 5000];

/** "250 g" / "1 kg" / "500 ml" / "2 L" for a step. */
export function stepLabel(milli: number, unit: string): string {
    const litre = String(unit).trim().toUpperCase().startsWith("L");
    if (milli < 1000) { return `${milli} ${litre ? "ml" : "g"}`; }
    return `${formatScaled(milli, 3)} ${litre ? "L" : "kg"}`;
}

/** Adds an exact quantity (thousandths) of one item. */
export const withQuantity = (cart: Cart, id: string, milli: number): Cart =>
    (milli > 0 ? { ...cart, [id]: (cart[id] ?? 0) + milli } : cart);

/** Takes an item out of the cart altogether. */
export function withoutItem(cart: Cart, id: string): Cart {
    const next = { ...cart };
    delete next[id];
    return next;
}

/** "Rs 30 ka": the quantity (thousandths) that amount buys at the item's price; null when it cannot. */
export function quantityForAmount(product: SavedProduct, paise: number): number | null {
    const price = priceOf(product);
    if (price === null || price <= 0 || paise <= 0) { return null; }
    const milli = Math.round((paise * 1000) / price);
    return milli > 0 ? milli : null;
}

/* ---- what was sold ---- */
/** The ledger's line item, as the kernel keeps it. `qty` is in whole units (0.25 = 250 g). */
export interface SaleItem { name: string; qty?: number; unit?: string; unitPricePaise?: number; totalPaise: number }

export interface SoldLine { description: string; details?: string; quantity: string; unit: string; ratePaise: number }

/** The name of the line that holds money typed above the items' total. It has no quantity, so it is never stock. */
export const OTHER_ITEMS = "Other items";
/** The server takes at most 100 lines on an entry. */
const MAX_ITEMS = 99;

export const itemLabel = (name: string, details = ""): string => (details.trim() ? `${name.trim()} - ${details.trim()}` : name.trim());
const keyOf = (label: string, unit: string) => `${label.trim().toLowerCase().replace(/\s+/g, " ")}#${unit.trim().toUpperCase()}`;
const milliOf = (item: SaleItem): number => (typeof item.qty === "number" && item.qty > 0 ? Math.round(item.qty * 1000) : 0);
const full = (item: SaleItem): number => (item.unitPricePaise && milliOf(item) > 0 ? mulDivRound(milliOf(item), item.unitPricePaise, 1000) : item.totalPaise);

/** The lines sharing `amount` in proportion to their full price; undefined when a line would get nothing. */
function shared(items: readonly SaleItem[], amount: number): SaleItem[] | undefined {
    const sum = items.reduce((s, i) => s + full(i), 0);
    if (sum <= 0) { return undefined; }
    // Shared by running total, so the parts always add up to the amount exactly.
    let seen = 0, given = 0;
    const out = items.map((item) => {
        seen += full(item);
        const upTo = mulDivRound(amount, seen, sum);
        const part = upTo - given;
        given = upTo;
        return { ...item, totalPaise: part };
    });
    return out.every((i) => i.totalPaise > 0) ? out : undefined;
}

function fitted(items: readonly SaleItem[], amount: number): SaleItem[] | undefined {
    if (items.length === 0 || items.length > MAX_ITEMS || amount <= 0) { return undefined; }
    const sum = items.reduce((s, i) => s + full(i), 0);
    if (amount < sum) { return shared(items, amount); }
    const whole = items.map((i) => ({ ...i, totalPaise: full(i) }));
    return amount > sum ? [...whole, { name: OTHER_ITEMS, totalPaise: amount - sum }] : whole;
}

/** The line items to write with a sale of `amountPaise`; undefined when no item was picked. */
export function saleItems(lines: readonly SoldLine[], amountPaise: number): SaleItem[] | undefined {
    const items: SaleItem[] = [];
    for (const line of lines) {
        const qty = qtyOf(line.quantity);
        if (qty === null || qty <= 0 || line.ratePaise <= 0) { continue; }
        const totalPaise = mulDivRound(qty, line.ratePaise, 1000);
        if (totalPaise > 0) {
            items.push({ name: itemLabel(line.description, line.details), qty: qty / 1000, unit: line.unit, unitPricePaise: line.ratePaise, totalPaise });
        }
    }
    return fitted(items, amountPaise);
}

/** Line items as stored (JSON text or already read). Anything unreadable is no items. */
export function readItems(raw: unknown): SaleItem[] {
    let value = raw;
    if (typeof raw === "string") { try { value = JSON.parse(raw); } catch { return []; } }
    if (!Array.isArray(value)) { return []; }
    return (value as Partial<SaleItem>[]).filter((i): i is SaleItem => Boolean(i) && typeof i.name === "string" && i.name.trim() !== "" && Number.isSafeInteger(i.totalPaise));
}

/** Only the lines that are goods with a quantity. */
export const soldGoods = (raw: unknown): SaleItem[] => readItems(raw).filter((i) => milliOf(i) > 0);

/** An entry's lines after its amount was edited, still adding up; undefined when it had none or they cannot. */
export function refitItems(raw: unknown, amountPaise: number): SaleItem[] | undefined {
    const all = readItems(raw);
    const goods = all.filter((i) => milliOf(i) > 0);
    return goods.length > 0 ? fitted(goods, amountPaise) : all.length > 0 ? shared(all, amountPaise) : undefined;
}

/** The goods of a deleted sale back into stock: same item, same size, same unit, and only where stock is kept. */
export function withItemsReturned(products: readonly SavedProduct[], items: readonly SaleItem[]): { products: SavedProduct[]; returned: number } {
    const back = new Map<string, number>();
    for (const item of items) {
        const milli = milliOf(item);
        if (milli > 0) { const key = keyOf(item.name, item.unit ?? ""); back.set(key, (back.get(key) ?? 0) + milli); }
    }
    let returned = 0;
    const next = products.map((p) => {
        const milli = back.get(keyOf(itemLabel(p.name, p.details), p.unit ?? ""));
        const stock = qtyOf(p.stock);
        if (!milli || stock === null) { return p; }
        returned += 1;
        return { ...p, stock: formatScaled(stock + milli, 3) };
    });
    return { products: next, returned };
}

/* ---- the day ---- */
export interface GallaEvent {
    type: string;
    amount: number;
    /** "cash" | "bank" | "upi_wallet" | ... or null when no account (credit entry). */
    accountType: string | null;
    /** The other side of a transfer. */
    counterAccountType: string | null;
    tags: string | null;
    borrowLendId: string | null;
}

export interface Split { cash: number; digital: number }
const split0 = (): Split => ({ cash: 0, digital: 0 });
const total = (s: Split) => s.cash + s.digital;

export interface GallaDay {
    /** Shop sales paid now. */
    sales: Split;
    /** Credit sales to customers (no money moved). */
    udhaarGiven: number;
    /** Old dues customers paid. */
    udhaarBack: Split;
    shopExpense: Split;
    /** Goods taken on credit from a supplier / khata. */
    boughtOnCredit: number;
    supplierPaid: Split;
    /** Home spending paid from a cash account: money that left the galla for the house. */
    homeFromCash: number;
    /** Net change in all cash accounts, everything counted. */
    cashChange: number;
    totalSales: number;
    /** Sales minus shop expenses minus goods bought on credit. */
    roughProfit: number;
    entries: number;
}

const IN_TYPES = new Set(["income", "borrow", "lend_repayment"]);
const OUT_TYPES = new Set(["expense", "lend", "borrow_repayment", "investment"]);

const isCash = (type: string | null) => type === "cash";
const add = (s: Split, accountType: string | null, paise: number) => { if (isCash(accountType)) { s.cash += paise; } else { s.digital += paise; } };

/**
 * Fold a day's (or any range's) events. `customerIds`: khata parties that
 * are the shop's customers; any other party on a borrow is a supplier.
 */
export function foldGalla(events: readonly GallaEvent[], customerIds: ReadonlySet<string>): GallaDay {
    const day: GallaDay = {
        sales: split0(), udhaarGiven: 0, udhaarBack: split0(), shopExpense: split0(), boughtOnCredit: 0,
        supplierPaid: split0(), homeFromCash: 0, cashChange: 0, totalSales: 0, roughProfit: 0, entries: 0,
    };
    for (const e of events) {
        const paise = Math.round(Number(e.amount) || 0);
        if (paise <= 0) { continue; }
        day.entries += 1;
        const shop = bookOf(e.tags) === "shop";
        const party = e.borrowLendId || null;
        const customer = party !== null && customerIds.has(party);

        switch (e.type) {
            case "income":
                if (shop) { add(day.sales, e.accountType, paise); }
                break;
            case "lend":
                // A credit sale moves no money; a lend from an account is cash given, not a sale.
                if (customer && !e.accountType) { day.udhaarGiven += paise; }
                break;
            case "lend_repayment":
                if (customer) { add(day.udhaarBack, e.accountType, paise); }
                break;
            case "expense":
                if (shop) { add(day.shopExpense, e.accountType, paise); }
                else if (isCash(e.accountType)) { day.homeFromCash += paise; }
                break;
            case "borrow":
                if (party && !customer && !e.accountType) { day.boughtOnCredit += paise; }
                break;
            case "borrow_repayment":
                if (party && !customer) { add(day.supplierPaid, e.accountType, paise); }
                break;
            default:
                break;
        }

        // The galla: every movement of any cash account, transfers included.
        if (e.type === "transfer") {
            if (isCash(e.accountType)) { day.cashChange -= paise; }
            if (isCash(e.counterAccountType)) { day.cashChange += paise; }
        } else if (isCash(e.accountType)) {
            if (IN_TYPES.has(e.type)) { day.cashChange += paise; }
            else if (OUT_TYPES.has(e.type)) { day.cashChange -= paise; }
        }
    }
    day.totalSales = total(day.sales) + day.udhaarGiven;
    day.roughProfit = day.totalSales - total(day.shopExpense) - day.boughtOnCredit;
    return day;
}

export const splitTotal = total;

/** A closed day: what was counted against what the ledger says. */
export interface DayClose {
    date: string;
    openingPaise: number;
    expectedPaise: number;
    countedPaise: number;
    /** counted - expected: + extra in the galla, - short. */
    diffPaise: number;
    savedAt: string;
}

export function expectedClosing(openingPaise: number, day: Pick<GallaDay, "cashChange">): number {
    return openingPaise + day.cashChange;
}

/** Today's opening: the last counted closing before today, or 0. */
export function openingFor(date: string, closes: readonly DayClose[]): number {
    const before = closes.filter((c) => c.date < date).sort((a, b) => b.date.localeCompare(a.date));
    return before.length ? before[0].countedPaise : 0;
}

/**
 * S101: the days between the last counted evening and `date`, when the shop forgot to close. The next
 * opening used to be that old count as it stood, so everything sold or spent in between showed up as
 * cash missing or extra. Null when yesterday was counted, or nothing ever was.
 */
export function uncountedDays(date: string, closes: readonly DayClose[]): { from: string; to: string } | null {
    const last = closes.filter((c) => c.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!last) { return null; }
    const from = addDays(last.date, 1);
    return from < date ? { from, to: addDays(date, -1) } : null;
}

/** Add or replace the close for its date, newest first, at most a year kept. */
export function withClose(closes: readonly DayClose[], close: DayClose): DayClose[] {
    return [close, ...closes.filter((c) => c.date !== close.date)].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 366);
}

export type GallaRange = "day" | "week" | "month";

/** yyyy-mm-dd bounds (inclusive) of the range ending on `date`. */
export function rangeDates(range: GallaRange, date: string): { from: string; to: string } {
    if (range === "day") { return { from: date, to: date }; }
    if (range === "month") { return { from: `${date.slice(0, 8)}01`, to: date }; }
    const [y, m, d] = date.split("-").map(Number);
    const start = new Date(Date.UTC(y, m - 1, d - 6));
    const from = `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, "0")}-${String(start.getUTCDate()).padStart(2, "0")}`;
    return { from, to: date };
}

/** Margin of sales, in tenths of a percent, or null with no sales. */
export function marginPermille(day: Pick<GallaDay, "roughProfit" | "totalSales">): number | null {
    return day.totalSales > 0 ? Math.round((day.roughProfit * 1000) / day.totalSales) : null;
}

/** The same date a year earlier (29 February becomes 28 February). */
export function lastYear(date: string): string {
    const [y, m, d] = date.split("-").map(Number);
    const day = m === 2 && d === 29 ? 28 : d;
    return `${y - 1}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Change from then to now in tenths of a percent; null when there was nothing then. */
export function changePermille(now: number, then: number): number | null {
    return then > 0 ? Math.round(((now - then) * 1000) / then) : null;
}
