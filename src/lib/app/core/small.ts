/**
 * The few pieces the app's rules in this folder share, copied from
 * features/{vehicles,customers,books,tools} of the app. This folder is the
 * app's own arithmetic, file by file, so a bill, a wage or a patti made on
 * the website is the one the phone would have made. Change a rule in the
 * app first and copy it here.
 */
export type WeightUnit = "kg" | "litre";
export interface MixedQty { ml: number; grams?: number }
export const customerTag = (id: string) => `cust:${id}`;
/** Every entry these rules plan is a business one; the website adds the open profile's own tags. */
export const withBook = (_tags: undefined, _book: "shop"): string[] => ["book:shop"];

export interface VehicleTotals { inPaise: number; outPaise: number; creditPaise: number }
export interface VehicleRow { type: string; amount: number; accountId: string | null; tags: string | null }

const INFLOW: ReadonlySet<string> = new Set(["income", "borrow", "lend_repayment"]);
const OUTFLOW: ReadonlySet<string> = new Set(["expense", "lend", "borrow_repayment", "investment"]);
const CREDIT_CAPABLE: ReadonlySet<string> = new Set(["lend", "borrow", "lend_repayment", "borrow_repayment"]);

/** The same fold for any label on an entry (a vehicle, a customer): `keyOf` names the bucket. */
export function foldRowsBy<R extends VehicleRow>(rows: readonly R[], keyOf: (row: R) => string | null): Record<string, VehicleTotals> {
    const totals: Record<string, VehicleTotals> = {};
    for (const row of rows) {
        const id = keyOf(row);
        if (!id) { continue; }
        const target = (totals[id] ??= { inPaise: 0, outPaise: 0, creditPaise: 0 });
        const amount = Number(row.amount) || 0;
        const cashMoved = !CREDIT_CAPABLE.has(row.type) || Boolean(row.accountId);
        if (!cashMoved) {
            if (row.type === "lend") { target.creditPaise += amount; } else if (row.type === "borrow" && (row.tags ?? "").split(",").some((t) => t.trim().startsWith("veh:"))) { target.outPaise += amount; }
            continue;
        }
        if (INFLOW.has(row.type)) { target.inPaise += amount; }
        else if (OUTFLOW.has(row.type)) { target.outPaise += amount; }
    }
    return totals;
}

export interface ItemBatch {
    id: string;
    batch: string;
    /** yyyy-mm-dd; a month-only expiry is stored as its last day. */
    expiry: string;
    /** How many of this batch are left, as typed. Optional. */
    qty?: string;
}

export interface SavedProduct {
    id: string;
    name: string;
    details: string;
    kind: "goods" | "service";
    category: string;
    hsn: string;
    unit: string;
    pricing: "rate" | "amount";
    /** Rupees as typed, up to 2 decimals. Empty = ask every time. */
    rate: string;
    gstRate: string;
    customRate: string;
    /** How often it was put on a bill: the most used come first. */
    uses: number;
    /** Light stock: quantity in hand as typed (up to 3 decimals), in `unit`. Missing = not tracked. */
    stock?: string;
    /** Reorder when stock falls to this or below. */
    minStock?: string;
    /** The code printed on the pack (EAN/UPC or the shop's own), for scanning. */
    barcode?: string;
    /** Batches with an expiry (medicines, packed food): what to sell first and what to send back. */
    batches?: ItemBatch[];
    /** S101: `rate` has GST in it (an MRP): on a GST invoice the tax is taken out of it, not added. */
    taxIn?: boolean;
    /** S101: the GST percent paid on that last purchase. A shop that cannot claim it back counts it in the cost. */
    costGst?: string;
    /** S54: what one unit cost at the last purchase, in rupees before GST - the cost behind profit. */
    cost?: string;
    updatedAt: string;
}

export function productKey(name: string, details = ""): string {
    return `${name.trim().toLowerCase().replace(/\s+/g, " ")}|${details.trim().toLowerCase().replace(/\s+/g, " ")}`;
}


/* features/customers/udhaar.ts */
const parts = (d: string) => d.slice(0, 10).split("-").map(Number) as [number, number, number];
export function daysBetween(a: string, b: string): number { const [ay, am, ad] = parts(a); const [by, bm, bd] = parts(b); return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000); }
export function addDays(date: string, days: number): string { const [y, m, d] = parts(date); return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10); }
