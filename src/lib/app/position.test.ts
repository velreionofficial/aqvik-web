import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePosition, position, stockValue } from "./position.ts";

test("have minus owe is the owner's own money - the app's figures exactly", () => {
  const p = position({
    accounts: [{ type: "cash", balancePaise: 1500000 }, { type: "bank", balancePaise: 4000000 }, { type: "upi_wallet", balancePaise: 250000 }, { type: "credit_card", balancePaise: -300000 }],
    customerBalances: [200000, 0, 350000, -50000],
    supplierDues: [700000, 0, 100000],
    stockPaise: 6000000,
    file: { owned: [{ id: "o1", name: "Tempo", amountPaise: 25000000 }], loans: [{ id: "l1", name: "Bank loan", amountPaise: 12000000 }] },
  });
  assert.deepEqual(p.have.map((l) => l.paise), [1500000, 4250000, 550000, 6000000, 25000000]);
  assert.deepEqual(p.owe.map((l) => l.paise), [800000, 50000, 300000, 12000000]);
  assert.equal(p.havePaise, 37300000);
  assert.equal(p.owePaise, 13150000);
  assert.equal(p.ownPaise, 24150000);
  assert.equal(p.have[2]?.label, "Customers owe me (2 people)");
});

test("an empty business is zeros; an overdrawn account is owed, not a negative holding", () => {
  assert.deepEqual(position({ accounts: [], customerBalances: [], supplierDues: [], stockPaise: 0, file: { owned: [], loans: [] } }), { have: [], owe: [], havePaise: 0, owePaise: 0, ownPaise: 0 });
  const p = position({ accounts: [{ type: "bank", balancePaise: -100 }], customerBalances: [], supplierDues: [], stockPaise: 0, file: { owned: [], loans: [] } });
  assert.equal(p.have.length, 0);
  assert.equal(p.ownPaise, -100);
});

test("reads the owner's lists and the stock file safely", () => {
  assert.deepEqual(parsePosition(null), { owned: [], loans: [] });
  assert.deepEqual(parsePosition({ owned: [{ id: "a", name: " Tempo ", amountPaise: 5, updatedAt: "t" }, { id: "a", name: "Twice", amountPaise: 5 }, { id: "b", name: "", amountPaise: 5 }, { id: "c", name: "Zero", amountPaise: 0 }], loans: "x" }),
    { owned: [{ id: "a", name: "Tempo", amountPaise: 5 }], loans: [] });
  assert.equal(stockValue([{ name: "Rice", stock: "10", cost: "45.50" }, { name: "No cost", stock: "5" }, { name: "None", stock: "0", cost: "10" }, null, { name: "Kg", stock: "2.5", cost: "100" }]), 45500 + 25000);
  assert.equal(stockValue("x"), 0);
});
