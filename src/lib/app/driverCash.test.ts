import assert from "node:assert/strict";
import { test } from "node:test";
import { labelMoney, vehicleMoney } from "./books.ts";
import { costPlans, givePlan, movePlans, pocketOf, settlePlans, tripCash, type TripRef } from "./driverCash.ts";
import type { Planned, WEntry } from "./writes.ts";

const D = { id: "d", name: "Umesh" }; const T1: TripRef = { id: "t1", number: "T-0001", vehicleId: "V", customerId: "" }; const T2: TripRef = { ...T1, id: "t2", number: "T-0002" };
let n = 0; const e = (p: Planned, day: number): WEntry => ({ id: `e${(n += 1)}`, ...p, tags: [...p.tags], occurredAt: `2026-12-${String(day).padStart(2, "0")}T06:30:00.000Z` });
const cost = (c: string, amount: number, t = T1) => costPlans([{ category: c, categoryId: "x", amount, note: "" }], "P", t, "d")[0] as Planned;
const freight = (amount: number, t = T1): Planned => ({ type: "income", amount, accountId: "P", note: "Freight", tags: ["book:shop", `veh:V`, `trip:${t.id}`] });
// Given 40,000; bought sand 25,000, diesel 9,500, allowance 500; was paid the freight 61,225; gave back 50,000, kept 5,000 as salary.
const one = [e(givePlan(D, "P", "CASH", 4000000, T1), 1), e(cost("Shop expenses / Stock purchase", 2500000), 2), e(cost("Vehicle / Diesel & fuel", 950000), 2), e(cost("Vehicle / Driver daily allowance", 50000), 2), e(freight(6122500), 3),
  ...settlePlans(D, "P", { returned: 5000000, to: "SBI", salary: 500000, bhatta: 0, given: 0, from: "", vehicleId: "V" }, T1).map((p) => e(p, 4))];

test("S117: a driver's trip adds up from what he was given to what is left with him", () => {
  assert.deepEqual(tripCash(one, "P", "t1", 1122500), { beforePaise: 0, givenPaise: 4000000, freightPaise: 6122500, spentPaise: 3450000, keptPaise: 550000, returnedPaise: 5000000, otherPaise: 0, nowPaise: 1122500 });
});
test("S117: money in his hand is not a cost; the trip and the truck count only what was spent", () => {
  const m = labelMoney(one, "trip:t1");
  assert.deepEqual([m.inPaise, m.outPaise], [6122500, 3500000]);
  // The month's salary is the truck's cost, not this trip's.
  assert.equal(vehicleMoney(one, "V").outPaise, 4000000);
});
test("S117: what is left carries into the next trip by itself, and the first trip's own figures do not move", () => {
  const two = [...one, e(givePlan(D, "P", "CASH", 500000, T2), 10), e(cost("Vehicle / Toll", 200000, T2), 11)];
  const second = tripCash(two, "P", "t2", 1422500);
  assert.deepEqual([second.beforePaise, second.givenPaise, second.spentPaise, second.nowPaise], [1122500, 500000, 200000, 1422500]);
  const first = tripCash(two, "P", "t1", 1422500);
  assert.deepEqual([first.beforePaise, first.givenPaise, first.otherPaise], [0, 4000000, 300000]);
  // Before anything is written for a trip, all he has is what he brings to it.
  assert.equal(tripCash(two, "P", "t3", 1422500).beforePaise, 1422500);
});
test("S117: he can spend his own, and is then owed it", () => {
  const own = [e(cost("Vehicle / Tyres", 800000), 1)];
  assert.deepEqual([tripCash(own, "P", "t1", -800000).beforePaise, tripCash(own, "P", "t1", -800000).nowPaise], [0, -800000]);
  assert.deepEqual(settlePlans(D, "P", { returned: 0, to: "", salary: 0, bhatta: 0, given: 800000, from: "CASH", vehicleId: "" }, null).map((p) => [p.type, p.accountId, p.counterAccountId, p.amount]), [["transfer", "CASH", "P", 800000]]);
});
test("S117: trip money written the old way moves into his pocket once", () => {
  const lend = (id: string, amount: number): WEntry => ({ id, type: "lend", amount, accountId: "CASH", borrowLendId: "d", note: "Driver advance", occurredAt: "2026-12-01T06:30:00.000Z", tags: ["book:shop", "veh:V", "trip:t1", "staff:d"] });
  const o = { now: "2026-12-27T06:30:00.000Z", today: "2026-12-27", newId: () => "new" };
  const all = movePlans([lend("a", 100)], D, "P", 100, o);
  assert.deepEqual([all.items[0]?.event.type, all.items[0]?.event.counterAccountId, all.items[0]?.event.borrowLendId, all.items[0]?.event.tags, all.items[1]?.isDeleted], ["transfer", "P", undefined, ["book:shop", "trip:t1", "staff:d"], true]);
  const some = movePlans([lend("a", 100), { ...lend("b", 40), type: "lend_repayment", accountId: null }], D, "P", 60, o);
  assert.deepEqual([some.items.length, some.plan?.type, some.plan?.amount, some.plan?.accountId], [0, "lend_repayment", 60, "P"]);
  assert.deepEqual(movePlans([], D, "P", 0, o), { items: [], plan: null });
});
test("S117: his pocket is found by its id, or by its name when an older phone dropped the id", () => {
  const a = [{ id: "1", name: "Cash" }, { id: "2", name: "Umesh (driver)" }];
  assert.equal(pocketOf({ name: "Umesh", cashId: "2" }, a)?.id, "2"); assert.equal(pocketOf({ name: "umesh " }, a)?.id, "2"); assert.equal(pocketOf({ name: "Raju" }, a), undefined);
});
test("S122: a customer who paid the driver, written on the customer's page, is that trip's freight in his hand", () => {
  const given = e(givePlan(D, "P", "CASH", 3000000, T1), 1); const got = e({ type: "lend_repayment", amount: 4740000, accountId: "P", borrowLendId: "rahul", note: "", tags: ["book:shop", "cust:rahul"] }, 3);
  const c = tripCash([given, got], "P", "t1", 7740000, new Map([[got.id, 4740000]]));
  assert.deepEqual([c.beforePaise, c.givenPaise, c.freightPaise, c.otherPaise, c.nowPaise], [0, 3000000, 4740000, 0, 7740000]);
  // Half of it was for this trip: the rest is something else, and it still adds up.
  const half = tripCash([given, got], "P", "t1", 7740000, new Map([[got.id, 2000000]]));
  assert.deepEqual([half.beforePaise, half.freightPaise, half.otherPaise], [0, 2000000, 2740000]);
});
test("S122: toll the owner paid leaves his account, and the khalasi's daily money is the khalasi's", () => {
  const p = costPlans([{ category: "Vehicle / Toll", categoryId: "x", amount: 100, note: "", accountId: "SBI" }, { category: "Vehicle / Diesel & fuel", categoryId: "x", amount: 200, note: "", accountId: "P" }, { category: "Vehicle / Driver daily allowance", categoryId: "x", amount: 300, note: "", accountId: "P", staffId: "k" }], "P", T1, "d", "P");
  assert.deepEqual(p.map((x) => [x.accountId, x.tags.filter((t) => /^(staff|pay|trip):/.test(t))]), [["SBI", ["trip:t1"]], ["P", ["trip:t1", "staff:d"]], ["P", ["trip:t1", "staff:k", "pay:bhatta"]]]);
});

test("S143: diesel on udhaar is the truck's cost once, and paying the pump is not a second one", () => {
  const row = (type: string, amount: number, accountId: string | null, tags: string[]) => ({ id: type, type, amount, accountId, tags, occurredAt: "2026-12-10T08:00:00.000Z" }) as never;
  const m = vehicleMoney([row("lend", 5000, null, ["veh:V"]), row("borrow", 900, null, ["veh:V"]), row("borrow_repayment", 900, "a", []), row("borrow", 70, null, [])], "V");
  assert.deepEqual([m.outPaise, m.profitPaise], [900, 4100]);
});
