import assert from "node:assert/strict";
import { test } from "node:test";

import { buildBill, buildTrip, lineFromTrip, tripDues, tripProblem, type TripInput } from "./business.ts";
import { customerAccount, billAccount, type AccountEntry, type AccountInput } from "./core/account.ts";
import { gavePlans, hireAfter, hireState, ownersDue, ownPart, spanDays, tripsOnKhata } from "./core/supplyHelp.ts";
import { hireDue } from "./books.ts";
import { billAdjust, billInputs, billLines, inputPaise } from "./writes.ts";
import type { Profile } from "./profiles.ts";

const shop = { id: "transport", packId: "transport" } as Profile;
const lend = (trip: string, amount: number) => ({ type: "lend", amount, moved: false, party: "c", tags: ["book:shop", "cust:c", `trip:${trip}`] });
const trips = [{ id: "t1", number: "T-0001", date: "2026-12-05", customerId: "c", status: "closed", to: "Gaya", quantity: "10", unit: "ton", rate: "100", freight: "1200", vehicleId: "v" }, { id: "t2", number: "T-0002", date: "2026-12-09", customerId: "c", status: "closed", to: "Patna", quantity: "10", unit: "ton", rate: "90", freight: "900" }];

test("S125: a trip already on udhaar goes on the bill and is asked for once", () => {
  const on = tripsOnKhata([lend("t1", 120000)], "c");
  // Its freight was agreed at 1,200, not 10 x 100: the bill says 1,200 too.
  const lines = [lineFromTrip(trips[0]!, "BR1", on.get("t1")), lineFromTrip(trips[1]!, "", 90000), { ...lineFromTrip(trips[1]!), tripId: undefined, quantity: "1", rate: "50" }];
  const dues = tripDues(lines, on, trips, "c");
  assert.deepEqual(dues.plans.map((p) => [p.plan.amount, p.day, p.plan.tags.includes("trip:t2")]), [[90000, "2026-12-09", true]]);
  const { bill, entry, totalPaise } = buildBill({ date: "2026-12-28", customerId: "c", customerName: "C", notes: "", lines: dues.lines }, 1, shop, "b1");
  assert.equal(totalPaise, 120000 + 90000 + 5000);
  assert.deepEqual([entry?.type, entry?.amount], ["lend", 5000]);
  assert.deepEqual(bill.lines.map((l) => (l as { khata?: string }).khata ?? ""), ["120000", "90000", ""]);
  const only = buildBill({ date: "2026-12-28", customerId: "c", customerName: "C", notes: "", lines: tripDues([lines[0]!], on, trips, "c").lines }, 2, shop);
  assert.equal(only.entry, null);
});

test("S125: the statement and the bill show those trips as the bill's loads and end at the khata's due", () => {
  const e = (id: string, type: string, amount: number, day: string, tags: string[], moved = false, note = ""): AccountEntry => ({ id, type, amount, moved, party: "c", tags, note, day, at: `${day}T10:00:00Z`, mode: moved ? "Cash" : "" });
  const load = (amountPaise: number) => ({ date: "2026-12-05", vehicle: "", rst: "", challan: "", place: "", material: "Sand", quantity: "", unit: "", rate: "", gross: "", tare: "", extra: {}, amountPaise });
  const input: AccountInput = { customerId: "c", duePaise: 125000 - 30000 - 5000, trips: [], entries: [e("1", "lend", 120000, "2026-12-05", ["trip:t1"]), e("2", "lend", 5000, "2026-12-28", ["sbill:b1"]), e("3", "lend_repayment", 30000, "2026-12-20", [], true), e("4", "lend_repayment", 5000, "2026-12-21", ["gave:x"], true, "Diesel 50 litre")],
    bills: [{ id: "b1", number: "SB/1", date: "2026-12-28", live: true, tripIds: ["t1"], khataTrips: ["t1"], loads: [load(120000), load(5000)] }] };
  const all = customerAccount(input, "0000", "9999");
  assert.deepEqual([all.supply.length, all.supplyPaise, all.otherPaise, all.receivedPaise, all.closingPaise], [2, 125000, 0, 35000, 90000]);
  assert.deepEqual(all.payments.map((p) => p.mode), ["Cash", ""]);
  assert.equal(billAccount(input, "b1", "2026-12-28")?.closingPaise, 90000);
  // The trip's freight was corrected later: the loads stay as billed and the difference is its own line.
  const changed = customerAccount({ ...input, duePaise: input.duePaise + 1000, entries: input.entries.map((x) => (x.id === "1" ? { ...x, amount: 121000 } : x)) }, "0000", "9999");
  assert.deepEqual([changed.supplyPaise, changed.otherPaise, changed.closingPaise], [125000, 1000, 91000]);
  const off = customerAccount({ ...input, bills: input.bills.map((b) => ({ ...b, live: false })), duePaise: 85000, entries: [...input.entries, e("5", "lend_repayment", 5000, "2026-12-28", ["sbill:b1"])] }, "0000", "9999");
  assert.deepEqual([off.supply.length, off.closingPaise], [1, 85000]);
});

test("S125: editing or cancelling such a bill moves only its own part", () => {
  const raw = [{ id: "a", date: "2026-12-05", material: "S", quantity: "", unit: "ton", rate: "", amount: "1200.00", tripId: "t1", khata: "120000" }, { id: "b", date: "2026-12-06", material: "S", quantity: "1", unit: "ton", rate: "50", amount: "50.00" }];
  const lines = billInputs(raw); const part = (l: typeof lines) => ownPart(l.map((x) => ({ paise: inputPaise(x), khata: x.khata })));
  assert.equal(part(lines), 5000);
  assert.deepEqual(billAdjust({ id: "b", number: "1", customerId: "c" }, part(lines), 0, true)?.amount, 5000);
  // The trip itself was corrected to 1,300 and then the bill: nothing more is due from the bill.
  const next = tripDues(lines.map((l) => (l.tripId ? { ...l, keptPaise: 130000 } : l)), new Map([["t1", 130000]]), trips, "c", inputPaise);
  assert.deepEqual([part(next.lines), next.plans.length, (billLines(raw, next.lines, () => "x")[0] as { khata: string }).khata], [5000, 0, "130000"]);
  // Taking the trip off the bill leaves it on udhaar by itself.
  assert.equal(part(lines.filter((l) => !l.tripId)), 5000);
  // A row of an older bill has its trip inside the bill's entry: it is not written again.
  assert.equal(tripDues([{ ...lines[0]!, khata: undefined }], new Map(), trips, "c", inputPaise).plans.length, 0);
});

test("S125: diesel from a customer comes off the due, is the truck's cost, and leaves the cash alone", () => {
  const p = gavePlans({ kind: "diesel", paise: 500000, accountId: "cash", customerId: "c", vehicleId: "v", note: "Diesel", pair: "x" });
  assert.deepEqual(p.map((x) => [x.type, x.amount, x.accountId, x.tags.join()]), [["lend_repayment", 500000, "cash", "book:shop,cust:c,gave:x"], ["expense", 500000, "cash", "book:shop,veh:v,gave:x"]]);
  assert.equal(gavePlans({ kind: "money", paise: 1, accountId: "a", customerId: "c", note: "", pair: "x" }).length, 1);
});

const T: TripInput = { date: "2026-12-28", vehicleId: "", customerId: "c", customerName: "C", from: "A", to: "B", material: "", quantity: "", unit: "ton", rate: "", freight: "10000", freightMode: "credit", accountId: "", rst: "", challan: "", driverId: "", advance: "", hired: true, deal: "hire", hireVehicle: "br01x1", hireOwner: "Ramesh", hireAmount: "8000", hireNow: "3000", hireFrom: "cash" };
test("S125: somebody else's truck, on hire and on commission", () => {
  assert.equal(tripProblem(T), null);
  assert.equal(tripProblem({ ...T, hireVehicle: "" }), "hireVehicle"); assert.equal(tripProblem({ ...T, hireNow: "9000" }), "hireNow"); assert.equal(tripProblem({ ...T, hireFrom: "" }), "account");
  const { trip, entries } = buildTrip(T, 7, shop, "t7");
  assert.deepEqual([trip.vehicle, hireDue(trip)], ["BR01X1", 500000]);
  assert.deepEqual(entries.map((e) => [e.type, e.amount, e.tags.includes("hire:t7")]), [["lend", 1000000, false], ["expense", 300000, true]]);
  const c = buildTrip({ ...T, deal: "commission", freight: "500", fullFreight: "10000" }, 8, shop, "t8");
  assert.deepEqual([c.trip.deal, c.trip.fullFreight, hireDue(c.trip), c.entries.map((e) => e.amount)], ["commission", "10000", 0, [50000]]);
});

test("S125: a truck owner's hire is paid in parts, taken back, and added up by name", () => {
  const h = { owner: "Ramesh", amount: "8,000", paid: false };
  const a = hireAfter(h, 300000); assert.deepEqual([a.paid, hireState(a).leftPaise], [false, 500000]);
  const b = hireAfter(a, 500000); assert.deepEqual([b.paid, hireState(b).leftPaise], [true, 0]);
  assert.equal(hireState(hireAfter(b, -500000)).leftPaise, 500000);
  // Marked paid by the older app, which kept no figure: all of it was given, and a raised hire is owed again.
  assert.equal(hireState({ amount: "8000", paid: true }).leftPaise, 0); assert.equal(hireState(hireAfter({ amount: "8000", paid: true }, 0, "9000")).leftPaise, 100000);
  assert.deepEqual(ownersDue([{ id: "1", number: "T-1", hire: a }, { id: "2", number: "T-2", hire: { owner: "ramesh ", amount: "100" } }, { id: "3", number: "T-3" }]).map((o) => [o.paise, o.trips.length]), [[510000, 2]]);
});

test("S125: the days asked for", () => {
  assert.deepEqual(spanDays("month", "2026-12-28"), ["2026-12-01", "2026-12-31"]); assert.deepEqual(spanDays("last", "2027-01-03"), ["2026-12-01", "2026-12-31"]); assert.deepEqual(spanDays("dates", "", "2026-12-02", "2026-12-04"), ["2026-12-02", "2026-12-04"]);
});
