import assert from "node:assert/strict";
import { test } from "node:test";
import { bankLine, bankText } from "./core/bankLine.ts";
import { averageSum, CALCS, calcRows, calcStart, freightSum, loadSum, num, tripSum } from "./core/truckCalc.ts";
import { OLD_DUE, profitLoss } from "./books.ts";
import { accountInput } from "./customerBook.ts";
import { customerAccount } from "./core/account.ts";

test("S119: a trip's profit, selling the material or on freight only", () => {
  const v = { mode: "goods", qty: "39.5", sell: "1550", buy: "700", km: "400", avg: "4", price: "92", toll: "1,500", driver: "1000", loading: "", other: "300" };
  assert.deepEqual(tripSum(v), { earnedPaise: 6122500, goodsPaise: 2765000, dieselPaise: 920000, restPaise: 280000, costPaise: 3965000, profitPaise: 2157500, litres: 100, evenPaise: 100380 });
  // The lowest rate it names never loses money.
  assert.ok((tripSum({ ...v, sell: "1003.80" })?.profitPaise ?? -1) >= 0); assert.ok((tripSum({ ...v, sell: "1003.70" })?.profitPaise ?? 1) < 0);
  assert.equal(tripSum({ ...v, diesel: "10000" })?.dieselPaise, 1000000);
  assert.equal(tripSum({ mode: "freight", freight: "20000", diesel: "25000" })?.profitPaise, -500000);
  for (const x of [{}, { mode: "freight" }, { qty: "abc", sell: "5" }] as Array<Record<string, string>>) assert.equal(tripSum(x), null);
});
test("S119: the freight to ask carries the month's fixed costs", () => {
  const s = freightSum({ km: "500", avg: "4", price: "90", toll: "1000", monthKm: "5000", emi: "60000", salary: "15000", yearly: "120000", repair: "15000", profit: "10" });
  assert.deepEqual(s, { fixedPerKmPaise: 2000, runPerKmPaise: 2250, tripCostPaise: 2225000, askPaise: 2447500 });
  assert.equal(freightSum({ km: "500", avg: "0", price: "90", monthKm: "5000" }), null);
});
test("S119: average and load; nothing is shown until there is enough, and no number breaks it", () => {
  assert.deepEqual(averageSum({ begin: "1000", end: "1400", litres: "100", price: "90" }), { kmPerLitre: 4, perKmPaise: 2250, totalPaise: 900000 });
  assert.equal(averageSum({ begin: "1400", end: "1000", litres: "100" }), null);
  assert.deepEqual(loadSum({ length: "20", width: "8", height: "5", kg: "45", rate: "50" }), { cft: 800, tons: 36, worthPaise: 4000000 });
  assert.equal(num("-5"), 0); assert.equal(num("1,55,000.50"), 155000.5);
  for (const c of CALCS) for (const l of ["en", "hn", "hi"] as const) { assert.deepEqual(calcRows(c.id, calcStart(c), l, String), []); assert.ok(c.fields.every((f) => f.label.length === 3)); }
});
test("S119: which bank an account is in goes in and comes out of one line", () => {
  const b = { bank: "State Bank  of India", kind: "Current", last4: "1234 5678 4417" } as const;
  assert.equal(bankText(b), "State Bank of India · Current · A/c 4417"); assert.deepEqual(bankLine(bankText(b)), { bank: "State Bank of India", kind: "Current", last4: "4417" });
  assert.equal(bankText({ bank: "", kind: "", last4: "" }), ""); assert.deepEqual(bankLine("SBI Patna"), { bank: "SBI Patna", kind: "", last4: "" }); assert.deepEqual(bankLine(null), { bank: "", kind: "", last4: "" });
});
test("S119: what was owed before the books began is a due, never a sale, and is the hisaab's previous balance", () => {
  const e = (id: string, type: string, amount: number, tags: string[], accountId?: string) => ({ id, type, amount, borrowLendId: "c", accountId, note: "", occurredAt: `2026-12-2${id}T06:00:00.000Z`, tags });
  const list = [e("1", "lend", 500000, ["book:shop", OLD_DUE]), e("2", "lend", 100000, ["trip:t"]), e("3", "lend_repayment", 200000, [], "a"), e("4", "borrow", 70000, [OLD_DUE])];
  const pl = profitLoss(list); assert.equal(pl.soldOnCreditPaise, 100000); assert.equal(pl.boughtOnCreditPaise, 0); assert.equal(pl.profitPaise, 0);
  const a = customerAccount(accountInput({ customerId: "c", duePaise: 400000, entries: list.slice(0, 3), bills: [], trips: [], account: () => "Cash", truck: (x) => x }), "2026-12-01", "2026-12-31");
  assert.equal(a.openingPaise, 500000); assert.equal(a.supplyPaise, 100000); assert.equal(a.receivedPaise, 200000); assert.equal(a.closingPaise, 400000);
});
