import { test } from "node:test";
import assert from "node:assert/strict";
import { cropLine, cropMoney, parseCrops, perArea } from "./crops.ts";

test("reads the app's crops file: growing first, broken rows dropped", () => {
  const crops = parseCrops({ crops: [
    { id: "a", name: "Wheat", season: "rabi", year: 2026, area: "2.5", areaUnit: "bigha", status: "done", createdAt: "t3" },
    { id: "b", name: "Potato", season: "rabi", year: 2026, area: "", areaUnit: "bigha", status: "growing", createdAt: "t1" },
    { id: "b", name: "Twice" }, { id: "", name: "x" }, null, { id: "c", name: "Paddy", season: "monsoon", createdAt: "t2" },
  ] });
  assert.deepEqual(crops.map((c) => c.id), ["c", "b", "a"]);
  assert.equal(cropLine(crops[2]!), "Rabi 2026 · 2.5 bigha · finished");
  assert.equal(cropLine(crops[0]!), "All year");
  assert.deepEqual(parseCrops(null), []);
});

test("a crop's money follows the app's rule exactly", () => {
  const entries = [
    { type: "expense", amount: 750000, accountId: "a1", tags: "book:shop,crop:c1" },
    { type: "borrow", amount: 300000, accountId: null, tags: ["book:shop", "crop:c1", "cost:fertiliser"] },
    { type: "income", amount: 2000000, accountId: "a1", tags: "book:shop,crop:c1" },
    { type: "lend", amount: 500000, tags: "book:shop,crop:c1" },
    { type: "borrow", amount: 9999999, accountId: "a1", tags: "book:shop,crop:c1" },
    { type: "lend_repayment", amount: 100000, accountId: "a1", tags: "book:shop,crop:c1" },
    { type: "expense", amount: 777777, accountId: "a1", tags: "book:shop,crop:c10" },
  ];
  assert.deepEqual(cropMoney("c1", entries), { soldPaise: 2500000, receivedPaise: 2000000, toComePaise: 500000, costPaise: 1050000, paidPaise: 750000, onUdhaarPaise: 300000, profitPaise: 1450000 });
  assert.equal(cropMoney("c1", []).profitPaise, 0);
});

test("profit per unit of land only when the land is known", () => {
  assert.equal(perArea(1450000, "2.5"), 580000);
  assert.equal(perArea(1450000, ""), null);
  assert.equal(perArea(1450000, "abc"), null);
});
