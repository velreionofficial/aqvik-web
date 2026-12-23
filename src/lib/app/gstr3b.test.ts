import { test } from "node:test";
import assert from "node:assert/strict";
import { creditLeft, gstr3b, inputTax, outputTax, setOff } from "./gstr3b.ts";
import type { NoteDoc, SaleDoc, SaleLine } from "./salesRegister.ts";
import { gstinCheckCharacter } from "../gst/gstin.ts";

/* The same cases as the app's features/business/__tests__/gstr3b.test.ts: the two must agree to the paisa. */
const OWN = "10";
const gstin = (first14: string) => first14 + gstinCheckCharacter(first14);
const line = (taxablePaise: number, gstBp: number, inter = false): SaleLine => {
  const tax = Math.round((taxablePaise * gstBp) / 10000);
  return { name: "x", unit: "NOS", qty: 1000, taxablePaise, hsn: "1", gstBp, cgstPaise: inter ? 0 : tax / 2, sgstPaise: inter ? 0 : tax / 2, igstPaise: inter ? tax : 0 };
};
const doc = (over: Partial<SaleDoc> & { lines: SaleLine[] }): SaleDoc => ({
  kind: "gst-invoice", number: "A", date: "2026-12-05", party: "P", buyerGstin: "", placeOfSupply: OWN,
  taxablePaise: over.lines.reduce((s, l) => s + l.taxablePaise, 0), cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 0, ...over,
});
const note = (kind: NoteDoc["kind"], over: Partial<SaleDoc> & { lines: SaleLine[] }): NoteDoc => ({ ...doc(over), kind, originals: [] });

test("set-off follows rule 88A: IGST credit first, CGST never pays SGST, and cash is spared where the order allows", () => {
  const p = setOff({ igstPaise: 100000, cgstPaise: 50000, sgstPaise: 50000 }, { igstPaise: 130000, cgstPaise: 40000, sgstPaise: 10000 });
  assert.equal(p.igst.cashPaise, 0);
  assert.equal(p.cashPaise, 20000);
  assert.equal(p.sgst.byCgstCreditPaise, 0);
  assert.equal(p.cgst.bySgstCreditPaise, 0);
  // Credit left is never negative and nothing is lost: liability = credit used + cash.
  const used = (h: typeof p.igst) => h.byIgstCreditPaise + h.byCgstCreditPaise + h.bySgstCreditPaise;
  for (const h of [p.igst, p.cgst, p.sgst]) assert.equal(h.liabilityPaise, used(h) + h.cashPaise);
  assert.deepEqual(setOff({ igstPaise: 0, cgstPaise: 9000, sgstPaise: 9000 }, { igstPaise: 0, cgstPaise: 20000, sgstPaise: 0 }).sgst.cashPaise, 9000);
});

test("3.1, 3.2, 4 and 6.1 from the month's invoices, notes and purchases", () => {
  const docs: SaleDoc[] = [
    doc({ number: "A", lines: [line(1000000, 1800), line(200000, 0)] }),
    doc({ number: "B", placeOfSupply: "09", lines: [line(300000, 1800, true)] }),
    doc({ number: "C", buyerGstin: gstin("09AAACR5055K1Z"), placeOfSupply: "09", lines: [line(500000, 1200, true)] }),
    doc({ number: "E", reverseCharge: true, lines: [line(400000, 500)] }),
    doc({ number: "OLD", date: "2026-11-30", lines: [line(999999, 1800)] }),
    { ...doc({ number: "BILL", lines: [line(5000, 0)] }), kind: "bill" },
  ];
  const notes = [note("credit-note", { number: "CN-1", lines: [line(100000, 1800)] }), note("debit-note", { number: "DN-1", date: "2026-11-01", lines: [line(1, 1800)] })];
  const purchases = [
    { date: "2026-12-03", gstPaise: 36000, supplierGstin: gstin("10AAAAA0000A1Z") },   // own State: half and half
    { date: "2026-12-04", gstPaise: 18000, supplierGstin: gstin("27AAAAA0000A1Z") },   // another State: IGST
    { date: "2026-12-05", gstPaise: 5000, supplierGstin: "" },                           // no GSTIN: no credit
    { date: "2026-12-06", gstPaise: 0, supplierGstin: "" },
    { date: "2026-11-06", gstPaise: 99999, supplierGstin: gstin("10AAAAA0000A1Z") },
  ];
  const g = gstr3b(docs, purchases, "2026-12", OWN, { igstPaise: 1000, cgstPaise: 0, sgstPaise: 0 }, notes);
  assert.equal(g.invoices, 4);
  assert.equal(g.outwardTaxablePaise, 1000000 + 300000 + 500000 - 100000);
  assert.deepEqual(g.outward, { igstPaise: 54000 + 60000, cgstPaise: 90000 - 9000, sgstPaise: 90000 - 9000 });
  assert.equal(g.nilPaise, 200000);
  assert.equal(g.reverseChargeSalesPaise, 400000);
  assert.deepEqual(g.interStateUnregistered, [{ place: "09", taxablePaise: 300000, igstPaise: 54000 }]);
  assert.deepEqual(g.itc, { igstPaise: 18000, cgstPaise: 18000, sgstPaise: 18000 });
  assert.deepEqual([g.itcPurchases, g.noCreditPurchases, g.creditNotes, g.debitNotes], [2, 1, 1, 0]);
  assert.equal(outputTax(g), 114000 + 162000);
  assert.equal(inputTax(g), 54000);
  assert.equal(g.payment.cashPaise, 114000 + 162000 - 54000 - 1000);
  assert.equal(creditLeft(g), 0);
});
