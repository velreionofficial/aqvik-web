import { test } from "node:test";
import assert from "node:assert/strict";
import { orderPattis, parsePattis, pattiTotals } from "./pattis.ts";

const p = (over: Record<string, unknown> = {}) => ({
  id: "p1", number: "P-0001", date: "2026-12-23", farmerId: "f1", farmerName: "Ram Kishan", buyerId: "b1", buyerName: "Gupta Traders",
  lines: [{ id: "l1", item: "Aloo", weight: "50", unit: "quintal", rate: "1200" }, { id: "l2", item: " Pyaz " }], grossPaise: 6000000, farmerNetPaise: 5590000, buyerTotalPaise: 6060000, status: "posted", ...over,
});

test("reads the app's pattis file and drops broken rows", () => {
  const list = parsePattis({ pattis: [p(), p(), { id: "x", date: "2026-12-23" }, p({ id: "y", date: "bad" }), p({ id: "z", status: "odd", grossPaise: -5 }), null] });
  assert.deepEqual(list.map((x) => [x.id, x.status, x.grossPaise]), [["p1", "posted", 6000000], ["z", "posted", 0]]);
  assert.equal(list[0]!.items, "Aloo, Pyaz");
  assert.deepEqual(parsePattis(null), []);
});

test("the day and the month add up as in the app; a cancelled patti counts for nothing", () => {
  const list = parsePattis({ pattis: [p(), p({ id: "p2", number: "P-0002", date: "2026-12-05", grossPaise: 1000000, farmerNetPaise: 940000, buyerTotalPaise: 1000000 }), p({ id: "p3", number: "P-0003", status: "cancelled" }), p({ id: "p4", date: "2026-11-30" })] });
  assert.deepEqual(pattiTotals(list, "2026-12-23"), { count: 1, grossPaise: 6000000, farmerNetPaise: 5590000, buyerTotalPaise: 6060000, earningPaise: 470000 });
  assert.deepEqual(pattiTotals(list, "2026-12"), { count: 2, grossPaise: 7000000, farmerNetPaise: 6530000, buyerTotalPaise: 7060000, earningPaise: 530000 });
  assert.deepEqual(orderPattis(list).map((x) => x.id), ["p3", "p1", "p2", "p4"]);
});
