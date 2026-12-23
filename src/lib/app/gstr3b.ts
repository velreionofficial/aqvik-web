/**
 * AQVIK on the web (S96): the month's GST laid out in GSTR-3B's own tables,
 * read-only. Everything below the types is the app's own code
 * (features/business/gstr3b.ts), copied line for line: 3.1 and 3.2 from the
 * GST invoices and the credit and debit notes, 4 from purchases with a
 * valid supplier GSTIN, and 6.1 by the set-off order rule 88A fixes (the
 * helper the app calls `use` is `spend` here: a lint rule reads `use` as a
 * React hook). The
 * bills come from the app's sales register (salesRegister.ts here). A
 * sheet to check against the portal, not a return. Pure; tested in
 * gstr3b.test.ts.
 */
import { checkGstin } from "../gst/gstin.ts";
import { type NoteDoc, noteSign, type SaleDoc, type SaleLine } from "./salesRegister.ts";

/** What a purchase needs to say for input credit. */
export interface PurchaseLike { date: string; gstPaise: number; supplierGstin: string }

export interface Heads { igstPaise: number; cgstPaise: number; sgstPaise: number }
export const NO_HEADS: Heads = { igstPaise: 0, cgstPaise: 0, sgstPaise: 0 };
const total = (h: Heads) => h.igstPaise + h.cgstPaise + h.sgstPaise;

export interface HeadPayment { liabilityPaise: number; byIgstCreditPaise: number; byCgstCreditPaise: number; bySgstCreditPaise: number; cashPaise: number }
export interface Payment { igst: HeadPayment; cgst: HeadPayment; sgst: HeadPayment; cashPaise: number; creditLeft: Heads }

/** Sets credit off against tax in the order the law fixes, sparing as much cash as that order allows. */
export function setOff(liability: Heads, credit: Heads): Payment {
    const head = (l: number): HeadPayment => ({ liabilityPaise: l, byIgstCreditPaise: 0, byCgstCreditPaise: 0, bySgstCreditPaise: 0, cashPaise: l });
    const igst = head(Math.max(0, liability.igstPaise));
    const cgst = head(Math.max(0, liability.cgstPaise));
    const sgst = head(Math.max(0, liability.sgstPaise));
    let ci = Math.max(0, credit.igstPaise);
    let cc = Math.max(0, credit.cgstPaise);
    let cs = Math.max(0, credit.sgstPaise);
    const spend = (h: HeadPayment, key: "byIgstCreditPaise" | "byCgstCreditPaise" | "bySgstCreditPaise", available: number, upTo = h.cashPaise): number => {
        const amount = Math.min(available, upTo, h.cashPaise);
        h[key] += amount; h.cashPaise -= amount;
        return available - amount;
    };
    // 1. IGST credit: IGST first.
    ci = spend(igst, "byIgstCreditPaise", ci);
    // Then CGST and SGST, in any proportion: first what their own credit cannot cover, then the rest.
    ci = spend(cgst, "byIgstCreditPaise", ci, Math.max(0, cgst.cashPaise - cc));
    ci = spend(sgst, "byIgstCreditPaise", ci, Math.max(0, sgst.cashPaise - cs));
    ci = spend(cgst, "byIgstCreditPaise", ci);
    ci = spend(sgst, "byIgstCreditPaise", ci);
    // 2. CGST credit: CGST, then IGST.
    cc = spend(cgst, "byCgstCreditPaise", cc);
    cc = spend(igst, "byCgstCreditPaise", cc);
    // 3. SGST credit: SGST, then IGST.
    cs = spend(sgst, "bySgstCreditPaise", cs);
    cs = spend(igst, "bySgstCreditPaise", cs);
    return { igst, cgst, sgst, cashPaise: igst.cashPaise + cgst.cashPaise + sgst.cashPaise, creditLeft: { igstPaise: ci, cgstPaise: cc, sgstPaise: cs } };
}

export interface Gstr3b {
    month: string;
    invoices: number;
    /** 3.1(a) */
    outwardTaxablePaise: number;
    outward: Heads;
    /** 3.1(c): lines at 0%. */
    nilPaise: number;
    /** Sales where the buyer pays the tax (reverse charge): value only, no tax of the seller's. */
    reverseChargeSalesPaise: number;
    /** 3.2 */
    interStateUnregistered: Array<{ place: string; taxablePaise: number; igstPaise: number }>;
    /** 4(A)(5) */
    itc: Heads;
    itcPurchases: number;
    /** Purchases with tax but no supplier GSTIN: no credit can be claimed on them. */
    noCreditPurchases: number;
    /** 6.1 */
    payment: Payment;
    /** Credit and debit notes dated in the month, already counted in 3.1 and 3.2 above. */
    creditNotes: number;
    debitNotes: number;
}

const inMonth = (date: string, month: string) => date.slice(0, 7) === month;

export function gstr3b(
    docs: readonly SaleDoc[], purchases: readonly PurchaseLike[], month: string, ownStateCode: string, openingCredit: Heads = NO_HEADS, notes: readonly NoteDoc[] = [],
): Gstr3b {
    const invoices = docs.filter((d) => d.kind === "gst-invoice" && inMonth(d.date, month));
    const monthNotes = notes.filter((n) => inMonth(n.date, month));
    const outward: Heads = { igstPaise: 0, cgstPaise: 0, sgstPaise: 0 };
    let outwardTaxablePaise = 0, nilPaise = 0, reverseChargeSalesPaise = 0;
    const byPlace = new Map<string, { taxablePaise: number; igstPaise: number }>();
    const count = (d: { buyerGstin: string; placeOfSupply: string; reverseCharge?: boolean; taxablePaise: number; lines: readonly SaleLine[] }, sign: 1 | -1) => {
        if (d.reverseCharge) { reverseChargeSalesPaise += sign * d.taxablePaise; return; }
        for (const line of d.lines) {
            if ((line.gstBp ?? 0) === 0) { nilPaise += sign * line.taxablePaise; continue; }
            outwardTaxablePaise += sign * line.taxablePaise;
            outward.igstPaise += sign * (line.igstPaise ?? 0); outward.cgstPaise += sign * (line.cgstPaise ?? 0); outward.sgstPaise += sign * (line.sgstPaise ?? 0);
            if (!d.buyerGstin && (line.igstPaise ?? 0) > 0) {
                const p = byPlace.get(d.placeOfSupply) ?? { taxablePaise: 0, igstPaise: 0 };
                p.taxablePaise += sign * line.taxablePaise; p.igstPaise += sign * (line.igstPaise ?? 0);
                byPlace.set(d.placeOfSupply, p);
            }
        }
    };
    for (const inv of invoices) { count(inv, 1); }
    for (const note of monthNotes) { count(note, noteSign(note)); }
    const itc: Heads = { igstPaise: 0, cgstPaise: 0, sgstPaise: 0 };
    let itcPurchases = 0, noCreditPurchases = 0;
    for (const p of purchases) {
        if (!inMonth(p.date, month) || p.gstPaise <= 0) { continue; }
        const supplier = checkGstin(p.supplierGstin ?? "");
        if (!supplier.ok) { noCreditPurchases += 1; continue; }
        itcPurchases += 1;
        if (supplier.stateCode === ownStateCode) {
            const half = Math.floor(p.gstPaise / 2);
            itc.cgstPaise += half; itc.sgstPaise += p.gstPaise - half;
        } else { itc.igstPaise += p.gstPaise; }
    }
    const credit: Heads = { igstPaise: itc.igstPaise + Math.max(0, openingCredit.igstPaise), cgstPaise: itc.cgstPaise + Math.max(0, openingCredit.cgstPaise), sgstPaise: itc.sgstPaise + Math.max(0, openingCredit.sgstPaise) };
    return {
        month, invoices: invoices.length, outwardTaxablePaise, outward, nilPaise, reverseChargeSalesPaise,
        interStateUnregistered: [...byPlace.entries()].filter(([, v]) => v.taxablePaise !== 0 || v.igstPaise !== 0).map(([place, v]) => ({ place, ...v })).sort((a, b) => a.place.localeCompare(b.place)),
        itc, itcPurchases, noCreditPurchases, payment: setOff(outward, credit),
        creditNotes: monthNotes.filter((n) => n.kind === "credit-note").length, debitNotes: monthNotes.filter((n) => n.kind === "debit-note").length,
    };
}

export const outputTax = (g: Gstr3b): number => total(g.outward);
export const inputTax = (g: Gstr3b): number => total(g.itc);
export const creditLeft = (g: Gstr3b): number => total(g.payment.creditLeft);
