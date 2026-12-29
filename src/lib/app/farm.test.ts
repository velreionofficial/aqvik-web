import assert from "node:assert/strict";
import { test } from "node:test";

import type { DairyEntry } from "./core/dairy.ts";
import { accountOf, afterCare, calvingDay, herdOf, itemQty, milkLeft, monthBook, newNames, yieldFrom, type Animal, type KhataRow } from "./core/farm.ts";
import { tabsFor } from "./tabs.ts";

const cow: Animal = { id: "a", name: "Cow 1", kind: "cow", state: "dry" };
const milk = (date: string, amountPaise: number, ml = 1000): DairyEntry => ({ id: date, partyId: "p", date, shift: "morning", ml, fatX10: 0, amountPaise });
const row = (type: string, amount: number, day: string, tags = ""): KhataRow => ({ id: day + type, type, amount, occurredAt: `${day}T06:30:00.000Z`, note: null, tags });

test("S146: an animal follows what was done for it, and names go on from those used", () => {
  const served = afterCare(cow, { kind: "served", date: "2026-03-01" }); assert.equal(calvingDay(served), "2026-12-09"); assert.equal(herdOf([served]).carrying, 1);
  const calved = afterCare(served, { kind: "calved", date: "2026-12-08" }); assert.equal(calved.state, "milking"); assert.equal(calved.servedOn, undefined);
  assert.deepEqual(newNames([cow], "Cow", 2), ["Cow 2", "Cow 3"]); assert.equal(itemQty("250", "kg"), 250); assert.equal(itemQty("2", "piece"), 2000);
});
test("S146: a buyer's account is worked back from today, and a milk bill is never counted beside its milk", () => {
  const a = accountOf({ rows: [row("lend_repayment", 5000, "2026-12-10"), row("lend", 3000, "2026-12-05", "cust:p,ditem:ghee"), row("lend", 9000, "2026-11-30", "cust:p,dairy:milk")], entries: [milk("2026-12-01", 6000), milk("2026-12-20", 6000)], direction: "sell", nowPaise: 19000, from: "2026-12-01", to: "2026-12-15" });
  assert.deepEqual([a.beforePaise, a.milkPaise, a.itemsPaise, a.paidPaise, a.duePaise], [9000, 6000, 3000, 5000, 13000]);
});
test("S146: the month's fodder, vet and own use; an animal bought is not a running cost", () => {
  const r = (type: string, amount: number, categoryName: string, tags: string) => ({ type, amount, categoryName, tags, accountId: "c" });
  const b = monthBook({ yields: [yieldFrom("2026-12-01", "morning", 10000, 1000, 0)], sold: [milk("2026-12-01", 60000, 9000)], bought: [], rows: [r("expense", 20000, "Dairy / Cattle feed", "feed:bhusa"), r("expense", 5000, "Dairy / Vet & medicine", "animal:a"), r("expense", 4000000, "Dairy / Animal purchase", "animal:a")] });
  assert.deepEqual([b.inPaise, b.outPaise, b.profitPaise, b.animalsOutPaise, b.perUnitPaise], [60000, 25000, 35000, 4000000, 2500]);
  assert.equal(milkLeft(yieldFrom("2026-12-01", "morning", 10000, 1000, 0), []).left, 9000);
});
test("S146: only a dairy has the animals' page", () => { assert.equal(tabsFor("dairy").includes("Herd"), true); assert.equal(tabsFor("kirana").includes("Herd"), false); });
