import { test } from "node:test";
import assert from "node:assert/strict";
import { godownView, hasGodowns, parseScaled, qtyText, SHOP } from "./godowns.ts";

const products = [
  { id: "cem", name: "Cement", unit: "BAG", stock: "100", cost: "380" },
  { id: "rod", name: "TMT rod", unit: "QTL", stock: "20", cost: "5500" },
  { id: "nil", name: "Untracked", unit: "NOS", cost: "10" },
  { id: "sand", name: "Sand", unit: "TON", stock: "5.5" },
];
const file = {
  godowns: [{ id: "g1", name: " Back godown " }, { id: "g2", name: "Bypass godown" }, { id: SHOP, name: "x" }, { id: "g1", name: "twice" }],
  holdings: [
    { productId: "cem", godownId: "g1", qtyX1000: 40000 }, { productId: "rod", godownId: "g1", qtyX1000: 30000 },
    { productId: "cem", godownId: "g2", qtyX1000: 0 }, { productId: "cem", godownId: "gone", qtyX1000: 9 }, { productId: "cem", godownId: "g1", qtyX1000: 1 },
  ],
  moves: [
    { id: "m1", date: "2026-12-22", productId: "cem", productName: "Cement", from: SHOP, to: "g1", qtyX1000: 40000, note: "", createdAt: "t1" },
    { id: "m2", date: "2026-12-23", productId: "rod", productName: "TMT rod", from: "g2", to: "g1", qtyX1000: 30000, note: "truck", createdAt: "t2" },
    { id: "m2", qtyX1000: 5 }, { id: "bad", productId: "cem", qtyX1000: 0 },
  ],
};

test("the shop holds whatever the godowns do not, and each place is valued at cost", () => {
  const v = godownView(file, products);
  assert.deepEqual(v.items.map((i) => [i.id, i.shopX1000, i.short]), [["rod", -10000, true], ["cem", 60000, false], ["sand", 5500, false]]);
  assert.deepEqual(v.items[1]!.held, [{ godownId: "g1", name: "Back godown", qtyX1000: 40000 }]);
  for (const i of v.items) assert.equal(i.shopX1000 + i.held.reduce((s, h) => s + h.qtyX1000, 0), i.stockX1000);
  assert.deepEqual(v.places, [
    { id: SHOP, name: "Shop", items: 2, valuePaise: 60 * 38000 },
    { id: "g1", name: "Back godown", items: 2, valuePaise: 40 * 38000 + 30 * 550000 },
    { id: "g2", name: "Bypass godown", items: 0, valuePaise: 0 },
  ]);
  assert.equal(v.short, 1);
});

test("moves are listed newest first with the places named; a holding of nothing is not shown", () => {
  const v = godownView(file, products);
  assert.deepEqual(v.moves, [
    { id: "m2", date: "2026-12-23", productName: "TMT rod", from: "Bypass godown", to: "Back godown", qtyX1000: 30000, note: "truck" },
    { id: "m1", date: "2026-12-22", productName: "Cement", from: "Shop", to: "Back godown", qtyX1000: 40000, note: "" },
  ]);
  assert.equal(v.items.find((i) => i.id === "cem")!.held.some((h) => h.godownId === "g2"), false);
});

test("without a godown there is nothing to show, and odd files do not break the page", () => {
  assert.equal(hasGodowns(file), true);
  assert.equal(hasGodowns({ godowns: [] }), false);
  assert.equal(hasGodowns(null), false);
  assert.deepEqual(godownView(null, null), { places: [{ id: SHOP, name: "Shop", items: 0, valuePaise: 0 }], items: [], moves: [], short: 0 });
  assert.deepEqual([parseScaled("1,250.5", 3), parseScaled("12.3456", 3), parseScaled("x", 3)], [1250500, null, null]);
  assert.deepEqual([qtyText(12500), qtyText(40000), qtyText(-10000), qtyText(5)], ["12.5", "40", "-10", "0.005"]);
});
