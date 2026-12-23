import { test } from "node:test";
import assert from "node:assert/strict";
import { hasRegister, monthFiles, registerDocs, registerMonth, shortUpTo } from "./salesRegister.ts";

/* Entries exactly as the app writes them (features/business/salesRegister.ts, pack()). */
const inv = (id: string, n: string, over: Record<string, unknown> = {}) => ({
  id, updatedAt: "t", k: "i", n, d: "2026-12-05", p: "Verma Traders", g: "", s: "10", t: [50000, 1250, 1250, 0, 52500], l: [["Sugar", "kg", 10000, 50000, "1701", 500, 1250, 1250, 0]], ...over,
});

test("knows a register file by its name", () => {
  assert.deepEqual(["sales-2026-12.json", "sales-2026-12.3.json", "sales-index.json", "history.json", "sales-2026-13.json"].map(registerMonth), ["2026-12", "2026-12", null, null, null]);
  assert.equal(hasRegister([{ name: "history.json" }, { name: "sales-index.json" }]), false);
  assert.equal(hasRegister([{ name: "sales-2026-11.json" }]), true);
});

test("unpacks a month's bills as the app reads them, across parts, once each, leaving out what is gone", () => {
  const files = [
    { name: "sales-2026-12.json", body: { docs: [inv("a", "INV-1"), inv("b", "INV-2", { gone: true }), { id: "bad", k: "i" }, null] } },
    { name: "sales-2026-12.2.json", body: { docs: [inv("a", "INV-1 again"), inv("c", "INV-3", { r: 1, g: "09AAACR5055K1ZK", s: "09" }), inv("d", "INV-4", { gone: true })] } },
    { name: "sales-2026-12.3.json", body: { docs: [inv("d", "INV-4")] } },
    { name: "sales-2026-11.json", body: { docs: [inv("z", "INV-0")] } },
    { name: "sales-2026-12.4.json", body: { docs: [
      { id: "n1", updatedAt: "t", k: "c", n: "CN-1", d: "2026-12-08", p: "Verma Traders", g: "", s: "10", t: [10000, 250, 250, 0, 10500], l: [["Sugar", "kg", 2000, 10000, "1701", 500, 250, 250, 0]], o: ["INV-1", ""] },
      { id: "b1", updatedAt: "t", k: "b", n: "B-1", d: "2026-12-07", p: "Ramesh", g: "", s: "", t: [84000, 0, 0, 0, 84000], l: [["Atta 10kg", "BAG", 2000, 84000]] },
    ] } },
    { name: "bookings.json", body: { docs: [inv("q", "NOT-A-BILL")] } },
  ];
  const { sales, notes } = registerDocs(files, "2026-12");
  assert.deepEqual(sales.map((d) => [d.kind, d.number]), [["gst-invoice", "INV-1"], ["gst-invoice", "INV-3"], ["bill", "B-1"]]);
  assert.deepEqual(sales[0], {
    kind: "gst-invoice", number: "INV-1", date: "2026-12-05", party: "Verma Traders", buyerGstin: "", placeOfSupply: "10",
    lines: [{ name: "Sugar", unit: "kg", qty: 10000, taxablePaise: 50000, hsn: "1701", gstBp: 500, cgstPaise: 1250, sgstPaise: 1250, igstPaise: 0 }],
    taxablePaise: 50000, cgstPaise: 1250, sgstPaise: 1250, igstPaise: 0, totalPaise: 52500,
  });
  assert.equal(sales[1]!.reverseCharge, true);
  assert.deepEqual(sales[2]!.lines, [{ name: "Atta 10kg", unit: "BAG", qty: 2000, taxablePaise: 84000 }]);
  assert.deepEqual(notes.map((n) => [n.kind, n.number, n.originals]), [["credit-note", "CN-1", ["INV-1"]]]);
  assert.deepEqual(registerDocs(files, "2026-10"), { sales: [], notes: [] });
});

test("says up to which month bills may be missing, from the earliest phone's start, and lists a month's files in order", () => {
  assert.equal(shortUpTo(null), "");
  assert.equal(shortUpTo({ starts: [{ id: "a", at: "2026-12-20T00:00:00.000Z", shortUpTo: "" }] }), "");
  assert.equal(shortUpTo({ starts: [
    { id: "late", at: "2027-01-05T00:00:00.000Z", shortUpTo: "" },
    { id: "first", at: "2026-12-20T00:00:00.000Z", shortUpTo: "2026-09" },
    { id: "first", at: "2026-01-01T00:00:00.000Z", shortUpTo: "2020-01" }, { id: "", at: "x" }, null,
  ] }), "2026-09");
  assert.equal(shortUpTo({ starts: [{ id: "a", at: "2026-12-20T00:00:00.000Z", shortUpTo: "soon" }] }), "");
  const names = ["sales-2026-12.10.json", "sales-2026-12.json", "sales-2026-11.json", "sales-2026-12.2.json", "sales-index.json"].map((name) => ({ name }));
  assert.deepEqual(monthFiles(names, "2026-12").map((f) => f.name), ["sales-2026-12.json", "sales-2026-12.2.json", "sales-2026-12.10.json"]);
});
