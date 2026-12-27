import assert from "node:assert/strict";
import { test } from "node:test";

import { billHtml, tripHtml } from "./billPrint.ts";
import { buildBill, buildTrip, lineFromTrip, type TripInput } from "./business.ts";
import { addOwnCategory, categoryGroups, categoryId, categoryLabel, categoryName, learnCategories, newCategory } from "./categories.ts";
import { inPdf, ownLines } from "./pdfText.ts";
import type { Profile } from "./profiles.ts";
import { qtyNote, readQty, tripFixes } from "./tripFix.ts";
import { billInputs, billLines, type WEntry } from "./writes.ts";

const truck: Profile = { id: "business", packId: "transport" };
const e = (id: string, type: string, amount: number, more: Partial<WEntry> = {}): WEntry => ({ id, type, amount, accountId: "a", occurredAt: "2026-12-26T07:00:00.000Z", note: "", tags: ["book:shop", "veh:T1", "cust:c1", "trip:t"], ...more }) as WEntry;
const o = () => { let n = 0; return { now: "2026-12-27T10:00:00.000Z", today: "2026-12-27", dayOf: (x: string) => x.slice(0, 10), newId: () => `n${++n}` }; };
const same = { tripId: "t", freightEntryId: "f", freightPaise: 3357500, vehicleId: "T1", customerId: "c1", was: { vehicleId: "T1", customerId: "c1" } };

test("S113: a new freight changes the freight entry and nothing else of the trip", () => {
  const { items, moved } = tripFixes([e("f", "income", 3160000), e("d", "expense", 1100000)], same, o());
  assert.deepEqual(items.map((x) => [x.isDeleted, x.event.id, x.event.amount]), [[false, "n1", 3357500], [true, "f", 3160000]]);
  assert.deepEqual(moved, [["f", "n1"]]);
  assert.equal(tripFixes([e("f", "income", 3357500)], same, o()).items.length, 0);
});

test("S113: another truck or customer takes every entry along; the driver's advance stays the driver's", () => {
  const rows = [e("f", "lend", 100, { accountId: null, borrowLendId: "c1" }), e("adv", "lend", 50, { borrowLendId: "drv", tags: ["book:shop", "veh:T1", "cust:c1", "trip:t", "staff:drv"] })];
  const { items } = tripFixes(rows, { ...same, freightPaise: 100, vehicleId: "T2", customerId: "c2" }, o());
  const now = items.filter((x) => !x.isDeleted).map((x) => x.event);
  assert.deepEqual(now.map((x) => x.borrowLendId), ["c2", "drv"]);
  assert.deepEqual(now[0]?.tags, ["book:shop", "trip:t", "veh:T2", "cust:c2"]);
  assert.ok(now[1]?.tags.includes("staff:drv"));
});

test("S113: what is left empty or answered no is not printed; a column nobody filled is not there", () => {
  for (const v of ["", " No ", "N/A", "na", "nahi", "नहीं", "-", undefined]) assert.equal(inPdf(v), "", String(v));
  for (const v of ["5824", "Noida", "0"]) assert.equal(inPdf(v), v);
  assert.deepEqual(ownLines({ "Gate pass": "88", Seal: "no", "": "x", "LR no": "4" }), [["Gate pass", "88"]]);
  const line = { date: "2026-12-26", quantity: "10", unit: "ton", rate: "800", material: "Sand" };
  const html = billHtml({ number: "1", lines: [{ ...line, rst: "N/A", challan: "512", extra: { "Gate pass": "88", Seal: "no" } }, { ...line, rst: "no", challan: "" }] }, {});
  assert.ok(!html.includes("<th>RST</th>") && html.includes("<th>Challan</th>") && html.includes("<th>Gate pass</th>") && !html.includes("Seal") && !html.includes("Truck"));
  assert.equal((html.match(/<th/g) ?? []).length, 8);
  assert.ok(html.includes('colspan="7">TOTAL'));
  const paper = tripHtml({ number: "T-0001", date: "2026-12-27", customer: "", from: "Gaya", to: "Patna", vehicle: "T1", driver: "", material: "<b>", quantity: "", unit: "ton", rate: "", rst: "no", challan: "9", freightPaise: 100, extra: { Seal: "7" } }, {});
  assert.ok(!paper.includes("RST") && paper.includes("Challan no.") && paper.includes("Seal") && !paper.includes("<b>&") && paper.includes("&lt;b&gt;") && !paper.includes("Customer"));
});

test("S113: a trip's challan and own lines reach the trip, its bill, and stay when the bill is corrected", () => {
  const t: TripInput = { date: "2026-12-26", vehicleId: "", customerId: "", customerName: "", from: "A", to: "B", material: "Sand", quantity: "1", unit: "ton", rate: "10", freight: "1,000", freightMode: "received", accountId: "a", rst: "", challan: "512", driverId: "", advance: "", extra: { " Gate pass ": " 88 ", empty: "" } };
  const { trip, entries } = buildTrip(t, 1, truck, "x");
  assert.deepEqual([trip.extra, trip.challan, trip.freight, entries[0]?.categoryId], [{ "Gate pass": "88" }, "512", "1000", "income-trips-freight"]);
  const { bill } = buildBill({ date: "2026-12-26", customerId: "c", customerName: "C", notes: "", lines: [lineFromTrip({ id: "x", quantity: "1", rate: "10", challan: "512", extra: { "Gate pass": "88" } })] }, 1, truck, "b");
  assert.deepEqual([bill.columns, bill.lines[0]?.extra], [["Gate pass"], { "Gate pass": "88" }]);
  const back = billLines(bill.lines, billInputs(bill.lines), () => "z");
  assert.deepEqual([back[0]?.challan, back[0]?.extra], ["512", { "Gate pass": "88" }]);
});

test("S113: home offers the app's whole list in groups; a trade its own, with what the person added", () => {
  const home = categoryGroups("salaried", "expense");
  for (const n of ["Food & Dining", "Groceries", "Transport", "Home", "Family", "Pets", "Travel"]) assert.ok(home.some((g) => g.name === n), n);
  assert.ok(!home.some((g) => g.name === "Vehicle" || g.name === "Farming"));
  assert.ok(categoryGroups("transport", "expense")[0]?.items.some((x) => categoryLabel(x.name, false) === "Material / stock bought"));
  const made = newCategory("  Police  chai ", "transport", "expense", "r1");
  assert.deepEqual(made, { id: "expense-u-vehicle-police-chai-r1", name: "Vehicle / Police chai", existing: false });
  addOwnCategory({ id: made!.id, name: made!.name, kind: "expense" });
  assert.equal(categoryName(made!.id), "Vehicle / Police chai");
  assert.equal(newCategory("police CHAI", "transport", "expense", "r2")?.id, made!.id);
  assert.equal(newCategory("Toll", "transport", "expense", "r2")?.id, categoryId("expense", "Vehicle / Toll"));
  assert.equal(newCategory("a/b", "transport", "expense", "r"), null);
  assert.ok(!categoryGroups("salaried", "expense").some((g) => g.items.some((x) => x.id === made!.id)));
  learnCategories([{ id: "u1", name: "Tuition didi", kind: "expense", isActive: true }, { id: "u2", name: "Old", kind: "expense", isActive: false }, null]);
  assert.deepEqual(categoryGroups("salaried", "expense")[0], { name: "own", items: [{ id: "u1", name: "Tuition didi" }] });
});

test("S113: quantity and rate are kept in the note and read back", () => {
  const n = qtyNote("120.5", "L", "92.5", "Gaya pump");
  assert.equal(n, "120.5 L × ₹92.5 · Gaya pump");
  assert.deepEqual(readQty(n), { qty: "120.5 L", rate: "₹92.5", rest: "Gaya pump" });
  assert.equal(qtyNote("", "L", "", " x "), "x"); assert.equal(readQty("hello"), null);
});
