import assert from "node:assert/strict";
import { test } from "node:test";

import { buildBill, buildTrip, financialYear, lineFromTrip, linePaise, pushBody, supplyBillNumber, tripProblem, tripsToBill, type TripInput } from "./business.ts";
import { inProfile, type Profile } from "./profiles.ts";

const shop: Profile = { id: "business", packId: "kirana" };
const truck: Profile = { id: "biz-transport", packId: "transport" };
const base: TripInput = { date: "2026-12-18", vehicleId: "br25ga9505", customerId: "c1", customerName: "Sanjay Ji", from: "Madhuban", to: "Patna", material: "10 MM", quantity: "39.1", unit: "ton", rate: "1500", freight: "58650", freightMode: "credit", accountId: "", rst: "500", challan: "", driverId: "", advance: "" };

test("a web trip carries the same record and entries as the app's", () => {
  const { trip, entries } = buildTrip(base, 7, truck, "tx1");
  assert.equal(trip.number, "T-0007");
  assert.equal(entries.length, 1);
  assert.equal(entries[0]!.type, "lend");
  assert.equal(entries[0]!.borrowLendId, "c1");
  assert.equal(entries[0]!.amount, 5865000);
  assert.deepEqual(entries[0]!.tags, ["book:shop", "veh:br25ga9505", "cust:c1", "trip:tx1", "prof:biz-transport"]);
  assert.equal(inProfile(entries[0]!.tags, truck), true);
  assert.equal(inProfile(entries[0]!.tags, shop), false);
  assert.equal(buildTrip({ ...base, freightMode: "later" }, 1, truck).entries.length, 0);
});

test("trip checks", () => {
  assert.equal(tripProblem({ ...base, to: "" }), "route");
  assert.equal(tripProblem({ ...base, freightMode: "credit", customerId: "" }), "creditNeedsCustomer");
  assert.equal(tripProblem({ ...base, freightMode: "received", accountId: "" }), "account");
  assert.equal(tripProblem({ ...base, freight: "abc" }), "freight");
  assert.equal(tripProblem(base), null);
});

test("a web supply bill: numbered by financial year, total on the customer's khata", () => {
  assert.equal(financialYear("2027-03-31"), "2026-27");
  assert.equal(supplyBillNumber("2026-12-18", 3), "SB/2026-27/0003");
  assert.equal(linePaise({ date: "", rst: "", vehicle: "", place: "", material: "DUST", quantity: "39.120", unit: "ton", rate: "950" }), 3716400);
  const { bill, entry, totalPaise } = buildBill({ date: "2026-12-18", customerId: "c1", customerName: "Sanjay Ji", notes: "", lines: [
    { date: "", rst: "516", vehicle: "br26gc0847", place: "Madhuban", material: "10 MM", quantity: "39.010", unit: "ton", rate: "1500" },
    { date: "", rst: "", vehicle: "", place: "", material: "", quantity: "", unit: "", rate: "" },
  ] }, 2, shop, "b9");
  assert.equal(bill.lines.length, 1);
  assert.equal(bill.lines[0]!.amount, "58515.00");
  assert.equal(totalPaise, 5851500);
  assert.deepEqual(entry.tags, ["book:shop", "cust:c1", "sbill:b9"]);
  const body = pushBody([entry], () => "00000000-0000-4000-8000-000000000000");
  assert.equal(body.deviceId, "aqvik-web");
  assert.equal(body.items[0]!.event.borrowLendId, "c1");
  assert.equal("accountId" in body.items[0]!.event, false);
});

test("driver advance on a web trip, as the app books it", () => {
  assert.equal(tripProblem({ ...base, advance: "2000" }), "advanceNeedsDriver");
  assert.equal(tripProblem({ ...base, advance: "2000", driverId: "d1" }), "account");
  const { trip, entries } = buildTrip({ ...base, advance: "2000", driverId: "d1", accountId: "acc" }, 1, truck, "tx");
  assert.equal(trip.driverId, "d1");
  const adv = entries.find((e) => e.note.startsWith("Driver advance"))!;
  assert.equal(adv.amount, 200000);
  assert.equal(adv.accountId, "acc");
  assert.equal(adv.borrowLendId, "d1");
  assert.ok(adv.tags.includes("staff:d1"));
});

test("bill from finished, unbilled trips", () => {
  const trips = [
    { id: "a", customerId: "c1", status: "closed", date: "2026-12-02", material: "DUST", quantity: "39", rate: "950", vehicleId: "br1", to: "Patna" },
    { id: "b", customerId: "c1", status: "open" },
    { id: "c", customerId: "c1", status: "closed", date: "2026-12-01" },
    { id: "d", customerId: "c2", status: "closed" },
  ];
  const ready = tripsToBill(trips, [{ status: "issued", lines: [{ tripId: "c" }] }], "c1");
  assert.deepEqual(ready.map((t) => t.id), ["a"]);
  const line = lineFromTrip(ready[0]!, "BR25GA9505");
  assert.equal(line.vehicle, "BR25GA9505");
  assert.equal(line.place, "Patna");
  const { bill } = buildBill({ date: "2026-12-18", customerId: "c1", customerName: "S", notes: "", lines: [line] }, 1, shop, "b1");
  assert.equal(bill.lines[0]!.tripId, "a");
});
