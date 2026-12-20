import assert from "node:assert/strict";
import { test } from "node:test";

import { byCategory, entriesCsv, istMonth, monthsOf, monthTotals, type SharedEntry } from "./caBooks.ts";

const e = (id: string, type: string, amount: number, occurredAt: string, categoryId: string | null = null, note = ""): SharedEntry =>
  ({ id, type, amount, occurredAt, accountId: "a1", counterAccountId: null, categoryId, borrowLendId: null, note, tags: [] });

const entries = [
  e("1", "income", 500000, "2026-12-05T06:00:00.000Z", "c-sales"),
  e("2", "expense", 120000, "2026-12-06T06:00:00.000Z", "c-diesel", "Diesel, BR25"),
  e("3", "expense", 30000, "2026-12-07T06:00:00.000Z", null),
  e("4", "lend", 80000, "2026-12-08T06:00:00.000Z"),
  e("5", "income", 100, "2026-11-30T19:00:00.000Z"),   // 00:30 IST on 1 Dec
];

test("S72: the CA reads month totals in Indian time", () => {
  assert.equal(istMonth("2026-11-30T19:00:00.000Z"), "2026-12");
  assert.deepEqual(monthsOf(entries), ["2026-12"]);
  assert.deepEqual(monthTotals(entries, "2026-12"), { incomePaise: 500100, expensePaise: 150000, creditGivenPaise: 80000, creditBackPaise: 0, netPaise: 350100, count: 5 });
  assert.deepEqual(byCategory(entries, "2026-12", new Map([["c-diesel", "Vehicle / Diesel & fuel"]])), [
    { name: "Vehicle / Diesel & fuel", paise: 120000 }, { name: "Uncategorised", paise: 30000 },
  ]);
});

test("S72: entries download as CSV with names, oldest first", () => {
  const csv = entriesCsv({ entries, accounts: [{ id: "a1", name: "SBI" }], categories: [{ id: "c-diesel", name: "Vehicle / Diesel & fuel" }] }, "2026-12");
  const lines = csv.trim().split("\n");
  assert.equal(lines[0], "Date,Type,Amount (Rs),Account,To account,Category,Note");
  assert.equal(lines[1], "2026-12-01,Income,1.00,SBI,,,");
  assert.equal(lines[3], "2026-12-06,Expense,1200.00,SBI,,Vehicle / Diesel & fuel,\"Diesel, BR25\"");
  assert.equal(lines.length, 6);
});
