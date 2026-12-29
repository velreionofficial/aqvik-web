import assert from "node:assert/strict";
import { test } from "node:test";

import { alreadyThere, appUrl, codeFrom, driverInput, driverUrl, eventId, idsUpTo, plansFor, sameBusiness, shareOf, spaced, strayIds, tripsIn, type Books, type DriverEntry, withHim } from "./driverLinks.ts";
import type { WEntry } from "./writes.ts";

const E1 = "11111111-1111-4111-8111-111111111111";
const e = (o: Partial<DriverEntry>): DriverEntry => ({ id: E1, kind: "diesel", amountPaise: 200000, day: "2026-12-28", tripId: "t1", note: "", km: null, ml: null, party: "", item: "", qty: "", status: "sent", reason: "", rev: 1, hasPhoto: false, eventIds: [], updatedAt: "", history: [], ...o });
const b: Books = { driver: { id: "d1", name: "Umesh" }, pocketId: "pk", trip: { id: "t1", number: "T-1", vehicleId: "BR1", customerId: "c1" }, vehicleId: "BR1", duePaise: 100000, leftPaise: 50000, accountId: "sbi", customerId: "" };

test("S146: a right answer has the id the phone gives it", async () => {
  assert.equal(await eventId(E1, 2, 0), "a0c2db44-2fe7-548b-ae8f-7fc473a16307");
  assert.equal((await idsUpTo(E1, 2)).length, 6); assert.equal((await idsUpTo(E1, 2))[3], await eventId(E1, 2, 0));
});
test("S146: what a right answer writes goes through the driver's pocket", () => {
  assert.deepEqual(plansFor(e({ ml: 20000 }), b), [{ type: "expense", amount: 200000, accountId: "pk", categoryId: "expense-vehicle-diesel-fuel", note: "Diesel · 20 L", tags: ["book:shop", "veh:BR1", "cust:c1", "trip:t1", "staff:d1"] }]);
  assert.deepEqual(plansFor(e({ kind: "food" }), b)[0]?.tags, ["book:shop", "veh:BR1", "cust:c1", "trip:t1", "staff:d1", "pay:bhatta"]);
  assert.deepEqual(plansFor(e({ kind: "advance" }), b).map((p) => [p.type, p.accountId, p.counterAccountId]), [["transfer", "sbi", "pk"]]);
  assert.deepEqual(plansFor(e({ kind: "returned" }), b).map((p) => [p.type, p.accountId, p.counterAccountId]), [["transfer", "pk", "sbi"]]);
  assert.deepEqual(plansFor(e({ kind: "freight", amountPaise: 150000 }), b).map((p) => [p.type, p.amount]), [["lend_repayment", 100000], ["income", 50000]]);
  assert.deepEqual(plansFor(e({ kind: "freight" }), { ...b, customerId: "c2" }).map((p) => [p.type, p.borrowLendId, p.tags]), [["lend_repayment", "c2", ["book:shop", "cust:c2", "with:t1"]]]);
  assert.deepEqual(plansFor(e({ kind: "udhaar", item: "Balu", qty: "10 ton" }), { ...b, customerId: "c2" }), [{ type: "lend", amount: 200000, borrowLendId: "c2", note: "Udhaar T-1 · Balu 10 ton", tags: ["book:shop", "veh:BR1", "cust:c2", "trip:t1"] }]);
  assert.equal(plansFor(e({ kind: "toll", tripId: "" }), { ...b, trip: null })[0]?.tags.includes("staff:d1"), true);
});
test("S146: only what no longer stands is taken out", async () => {
  assert.deepEqual(await strayIds(e({ rev: 1 })), []); assert.equal((await strayIds(e({ rev: 2 }))).length, 3);
  const id = await eventId(E1, 1, 0); assert.equal((await strayIds(e({ status: "confirmed", eventIds: [id] }))).includes(id), false);
});
test("S146: the same money near the same day is noticed, another kind or his other entry's is not", () => {
  const row = (o: Partial<WEntry>) => ({ id: "x", type: "expense", amount: 200000, tags: ["trip:t1"], occurredAt: "2026-12-27T06:00:00Z", categoryId: "expense-vehicle-diesel-fuel", ...o }) as unknown as WEntry;
  const of = { tripId: "t1", vehicleId: "BR1", staffId: "d1" };
  assert.equal(alreadyThere(e({}), [row({})], of, new Set())?.id, "x"); assert.equal(alreadyThere(e({}), [row({})], of, new Set(["x"])), null);
  assert.equal(alreadyThere(e({}), [row({ categoryId: "expense-vehicle-toll" })], of, new Set()), null); assert.equal(alreadyThere(e({}), [row({ occurredAt: "2026-12-20T06:00:00Z" })], of, new Set()), null);
});
test("S146: he is shown his own trips and never a customer or a freight", () => {
  const trips = tripsIn({ trips: [{ id: "t1", number: "T-1", driverId: "d1", status: "open", customerId: "c1", customerName: "Sanjay", freight: "61225", date: "2026-12-28" }, { id: "t2", driverId: "d2" }, null] });
  const s = JSON.stringify(shareOf(trips, "d1", 5)); assert.equal(s.includes("t2"), false); assert.equal(/Sanjay|61225|c1/.test(s), false);
  assert.deepEqual(tripsIn(null), []); assert.equal(spaced("1234567890"), "12345 67890");
  assert.equal(sameBusiness("legacy", "business"), true); assert.equal(sameBusiness("business", "biz-dairy"), false);
});

test("S148: the driver's page: the link, what is with him, and what he typed", () => {
  assert.equal(driverUrl("41890 98487"), "https://aqvik.com/driver#4189098487");
  assert.equal(codeFrom("#4189098487"), "4189098487");
  assert.equal(appUrl("4189098487", "https://aqvik.com"), "intent://driver/4189098487#Intent;scheme=aqvik;S.browser_fallback_url=https%3A%2F%2Faqvik.com%2Fdriver%3Fapp%3Dno%234189098487;end");
  const e = (over: object) => ({ kind: "diesel", amountPaise: 1000, status: "sent", updatedAt: "2026-12-29T10:00:00Z", ...over }) as never;
  const book = { share: { nowPaise: 10000, trips: [] }, sharedAt: "2026-12-29T09:00:00Z", entries: [e({}), e({ kind: "advance", amountPaise: 5000 }), e({ kind: "udhaar", amountPaise: 9999 }), e({ status: "confirmed", updatedAt: "2026-12-29T08:00:00Z" }), e({ status: "cancelled" })] };
  assert.deepEqual(withHim(book), { nowPaise: 14000, unchecked: 2 });
  const f = { amount: "2000", litre: "20.5", km: "1,20,500", party: "x", item: "", qty: "", note: " a ", day: "2026-12-29", tripId: "" };
  assert.deepEqual(driverInput("diesel", f, 200000, true), { kind: "diesel", amountPaise: 200000, day: "2026-12-29", tripId: "", note: "a", km: 120500, ml: 20500, party: "", item: "", qty: "" });
  assert.equal(driverInput("toll", { ...f, amount: "" }, null, true), "amount");
  assert.equal(driverInput("freight", f, 100, true), "trip");
  assert.equal(driverInput("other", { ...f, note: "" }, 100, false), "note");
  assert.equal(driverInput("udhaar", { ...f, amount: "" }, null, false), "party");
  assert.equal(driverInput("udhaar", { ...f, party: "Ramesh", amount: "" }, null, false), "qty");
  assert.equal(driverInput("udhaar", { ...f, party: "Ramesh", qty: "10 ton", amount: "abc" }, null, false), "amount");
  assert.equal(driverInput("diesel", { ...f, litre: "-2" }, 100, false), "litre");
});
