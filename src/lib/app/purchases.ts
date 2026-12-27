/**
 * AQVIK on the web (S61): the purchases a shop recorded in the app
 * ("purchases.json": { nextSeq, items }), read for the website. Entering a
 * purchase stays in the app, because it also moves stock on the phone.
 * Pure; tested in purchases.test.ts.
 */
import { checkGstin } from "../gst/gstin.ts";
import { records, text } from "./safe.ts";
export interface PurchaseRow {
  id: string; number: string; date: string; supplierName: string; billNumber: string; supplierGstin: string;
  mode: string; taxablePaise: number; gstPaise: number; totalPaise: number; lines: number;
  items: Array<{ name: string; quantity: string; unit: string; rate: string; gst: number }>;
}

const paise = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));

export function readPurchases(body: unknown): PurchaseRow[] {
  const items = (body as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) return [];
  return (items as Array<Record<string, unknown>>)
    .filter((p) => p && typeof p.id === "string" && typeof p.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.date as string))
    .map((p) => ({
      id: p.id as string, number: String(p.number ?? ""), date: p.date as string, supplierName: String(p.supplierName ?? ""),
      billNumber: String(p.billNumber ?? ""), supplierGstin: String(p.supplierGstin ?? ""), mode: String(p.mode ?? "none"),
      taxablePaise: paise(p.taxablePaise), gstPaise: paise(p.gstPaise), totalPaise: paise(p.totalPaise),
      lines: Array.isArray(p.lines) ? p.lines.length : 0,
      items: records(p.lines).map((l) => ({ name: text(l.name), quantity: text(l.quantity), unit: text(l.unit), rate: text(l.rate), gst: Number(l.gstRate) || 0 })),
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
}

/** A month's purchases: the total bought, the GST paid on it, and the part from registered suppliers (input tax can be claimed only there). */
export function purchaseMonth(rows: readonly PurchaseRow[], month: string) {
  const inMonth = rows.filter((r) => r.date.slice(0, 7) === month);
  return {
    count: inMonth.length,
    totalPaise: inMonth.reduce((s, r) => s + r.totalPaise, 0),
    gstPaise: inMonth.reduce((s, r) => s + r.gstPaise, 0),
    // Credit only from a supplier whose GSTIN is a real one, as the app counts it: a mistyped number earns none.
    claimableGstPaise: inMonth.filter((r) => checkGstin(r.supplierGstin).ok).reduce((s, r) => s + r.gstPaise, 0),
    udhaarPaise: inMonth.filter((r) => r.mode === "udhaar").reduce((s, r) => s + r.totalPaise, 0),
  };
}
