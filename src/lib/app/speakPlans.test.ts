import assert from "node:assert/strict";
import { test } from "node:test";

import { buildTrip, tripProblem } from "./business.ts";
import { dayIn } from "./core/dayIn.ts";
import { isFleetLine, mustChoose, NO_FLEET, understandFleet, type AnyLine, type Fleet, type NewTrip, type StaffPay, type TripCost, type TripGot } from "./core/fleetSpeak.ts";
import { isAction, speakOptionsFor, type SpeakAction } from "./core/speak.ts";
import type { Profile } from "./profiles.ts";
import { accountFor, fleetPlans, plainPlan, staffPlans, tripInputOf } from "./speakPlans.ts";

const T = "2026-12-29";
const fleet: Fleet = {
  canTrip: true, vehicles: [{ id: "BR26GC0847", number: "BR26GC0847" }, { id: "BR25GA9505", number: "BR25GA9505" }],
  trips: [{ id: "t7", number: "T-0007", vehicleId: "BR25GA9505", customerId: "c2", driverId: "d2", from: "Gaya", to: "Patna", open: true }],
  staff: [{ id: "d1", name: "Mahesh", role: "driver", vehicleId: "BR26GC0847" }, { id: "d2", name: "Raju", role: "driver", vehicleId: "BR25GA9505" }],
};
const customers = [{ id: "c1", name: "Sanjay Ji" }, { id: "c2", name: "Rahul Traders" }, { id: "c3", name: "Sanjay Kumar" }];
const say = (text: string, f: Fleet = fleet) => understandFleet(text, T, f, { customers, suppliers: [] }, speakOptionsFor("transport"), dayIn);
const brief = (l: AnyLine) => (isFleetLine(l) ? `${l.kind} ${l.amountPaise / 100} ${l.vehicleId}` : isAction(l) ? `${l.kind} ${l.amountPaise / 100}` : `? ${l.problem}`);
const NOTE = { salary: "Salary", bhatta: "Daily allowance", advance: "Advance", bills: "Bills for advance", returned: "Advance returned" };
const made = { id: "n1", number: "T-0008", vehicleId: "BR26GC0847", customerId: "c2", driverId: "d1", duePaise: 3160000, leftPaise: 0 };

test("S129: the website reads a whole trip the way the phone does", () => {
  const lines = say("0847 gaya se darbhanga bhada 31600 rahul udhaar diesel 9500 toll 1200 mahesh ko 2000 advance rahul ne 10000 diya");
  assert.deepEqual(lines.map(brief), ["trip 31600 BR26GC0847", "cost 9500 BR26GC0847", "cost 1200 BR26GC0847", "staff 2000 BR26GC0847", "got 10000 BR26GC0847"]);
  assert.deepEqual(say("डीजल 4000 टोल 300").map(brief), ["cost 4000 ", "cost 300 "]);
  assert.equal(mustChoose(say("sanjay ko 5000 udhaar")[0] as object), true);
  assert.equal(mustChoose(say("patna se gaya bhada 20000")[0] as object), true);
  assert.deepEqual(understandFleet("ramesh ko 200 udhaar 300 ki bikri upi", T, NO_FLEET, { customers: [{ id: "r", name: "Ramesh" }], suppliers: [] }, {}, dayIn).map(brief), ["udhaarGiven 200", "sale 300"]);
});

test("S129: a spoken trip is the trip form's own trip", () => {
  const [line] = say("0847 gaya se darbhanga 30 ton gitti bhada 31600 rahul udhaar");
  const input = tripInputOf(line as NewTrip & { day: string }, "cash1");
  assert.equal(tripProblem(input), null);
  const built = buildTrip(input, 8, { id: "p", packId: "transport" } as Profile, "n1");
  assert.equal(built.trip.number, "T-0008"); assert.equal(built.trip.driverId, "d1"); assert.equal(built.trip.quantity, "30");
  assert.deepEqual(built.entries.map((e) => [e.type, e.amount, e.borrowLendId]), [["lend", 3160000, "c2"]]);
  // Freight never said: the trip is kept, and no money is written for it.
  const bare = tripInputOf(say("0847 gaya se patna")[0] as NewTrip & { day: string }, "cash1");
  assert.equal(bare.freightMode, "later"); assert.equal(buildTrip(bare, 9, { id: "p", packId: "transport" } as Profile, "n2").entries.length, 0);
});

test("S129: a cost is the vehicle's, the trip's and its customer's; the driver's own payment comes from his pocket", () => {
  const [, diesel] = say("0847 gaya se darbhanga bhada 31600 rahul udhaar diesel 9500");
  assert.deepEqual(fleetPlans(diesel as TripCost, made, "cash1", "").map((p) => [p.type, p.amount, p.accountId, p.categoryId, p.tags]), [["expense", 950000, "cash1", "expense-vehicle-diesel-fuel", ["book:shop", "veh:BR26GC0847", "cust:c2", "trip:n1"]]]);
  const byDriver = fleetPlans(say("0847 mahesh ne toll 1200 diya")[0] as TripCost, made, "cash1", "pocket1")[0];
  assert.equal(byDriver?.accountId, "pocket1"); assert.ok(byDriver?.tags.includes("staff:d1"));
  assert.deepEqual(fleetPlans(diesel as TripCost, null, "cash1", "")[0]?.tags, ["book:shop", "veh:BR26GC0847"]);
});

test("S129: the customer's money brings that trip's udhaar down, and is never put on another customer's trip", () => {
  const got = say("gaadi 9505 rahul ne 5000 diya")[0] as TripGot;
  const own = { ...made, id: "t7", number: "T-0007", vehicleId: "BR25GA9505", duePaise: 900000 };
  assert.deepEqual(fleetPlans(got, own, "cash1", "").map((p) => [p.type, p.amount, p.tags]), [["lend_repayment", 500000, ["book:shop", "cust:c2", "with:t7"]]]);
  assert.deepEqual(fleetPlans(got, { ...own, duePaise: 0, leftPaise: 900000 }, "cash1", "").map((p) => [p.type, p.categoryId]), [["income", "income-trips-freight"]]);
  assert.deepEqual(fleetPlans(got, { ...own, customerId: "c1" }, "cash1", "")[0]?.tags, ["book:shop", "cust:c2"]);
});

test("S129: a driver's advance on a trip is trip money when his pocket is open, else an advance on his page", () => {
  const line = say("0847 mahesh ko 2000 advance")[0] as StaffPay; const mahesh = { id: "d1", name: "Mahesh", role: "driver" };
  assert.deepEqual(staffPlans(line, mahesh, made, "cash1", "pocket1", NOTE).map((p) => [p.type, p.accountId, p.counterAccountId]), [["transfer", "cash1", "pocket1"]]);
  const plain = staffPlans(line, mahesh, made, "cash1", "", NOTE)[0];
  assert.equal(plain?.type, "lend"); assert.deepEqual(plain?.tags, ["book:shop", "veh:BR26GC0847", "staff:d1", "trip:n1"]);
  const salary = staffPlans(say("mahesh ko 12000 salary")[0] as StaffPay, mahesh, null, "cash1", "", NOTE)[0];
  assert.equal(salary?.categoryId, "expense-vehicle-driver-pay"); assert.ok(salary?.tags.includes("pay:salary"));
});

test("S129: a shop's own words, and which account money goes to", () => {
  const shop = (text: string) => understandFleet(text, T, NO_FLEET, { customers: [{ id: "r", name: "Ramesh" }], suppliers: [{ id: "g", name: "Gupta" }] }, {}, dayIn)[0] as SpeakAction;
  assert.deepEqual([plainPlan(shop("300 ki bikri upi"), "a", {})].map((p) => [p?.type, p?.categoryId]), [["income", "income-shop-upi-sales"]]);
  assert.deepEqual([plainPlan(shop("ramesh ko 200 udhaar"), "", {})].map((p) => [p?.type, p?.borrowLendId, p?.tags]), [["lend", "r", ["book:shop", "cust:r"]]]);
  assert.equal(plainPlan(shop("bijli ka 800 kharcha"), "", {}), null);
  const accounts = [{ id: "c", type: "cash" }, { id: "b", type: "bank" }, { id: "p", type: "cash", driverId: "d1" }];
  assert.equal(accountFor(accounts, "cash"), "c"); assert.equal(accountFor(accounts, "upi"), "b"); assert.equal(accountFor([{ id: "only", type: "bank" }], "cash"), "only");
});
