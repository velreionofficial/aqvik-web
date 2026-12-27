import assert from "node:assert/strict";
import { test } from "node:test";
import { newTerms, payOf, salaryDue, type PayTerms } from "./core/salary.ts";
import { dueOf, onlyDriver, retag, staffTags, wageOf } from "./staffTags.ts";
import { needsOf } from "./overview.ts";

const T = (o: Partial<PayTerms> = {}): PayTerms => ({ salary: "15000", since: "2026-10-01", past: [], ...o });

test("a month that is over and not paid stays due, oldest settled first", () => {
  const d = salaryDue(T(), undefined, [{ day: "2026-11-05", amount: 1500000 }, { day: "2026-12-06", amount: 500000 }], "2026-12-27");
  assert.equal(d.duePaise, 1000000);
  assert.deepEqual(d.months.map((m) => [m.month, m.leftPaise]), [["2026-10", 0], ["2026-11", 1000000]]);
  // The month now running is not due yet; the day it is over, it is.
  assert.equal(salaryDue(T({ since: "2026-12-01" }), undefined, [], "2026-12-31").duePaise, 0);
  assert.equal(salaryDue(T({ since: "2026-12-01" }), undefined, [], "2027-01-01").duePaise, 1500000);
});
test("paid beyond what is due is for the running month, and pay before the start day is not counted", () => {
  const d = salaryDue(T({ since: "2026-11-01" }), undefined, [{ day: "2026-10-31", amount: 900000 }, { day: "2026-12-02", amount: 1700000 }], "2026-12-27");
  assert.equal(d.duePaise, 0); assert.equal(d.aheadPaise, 200000);
  assert.equal(salaryDue(T({ since: "" }), undefined, [], "2026-12-27").counted, false);
});
test("absences, half days and joining in mid-month are cut", () => {
  assert.equal(payOf(T({ since: "2026-11-16" }), undefined, "2026-11"), 750000);
  assert.equal(payOf(T({ since: "2026-11-01" }), { "2026-11-03": "A", "2026-11-04": "H", "2026-11-05": "H", "2026-11-06": "P" }, "2026-11"), 1400000);
  // An absence marked before they joined is not cut twice.
  assert.equal(payOf(T({ since: "2026-11-16" }), { "2026-11-03": "A" }, "2026-11"), 750000);
});
test("a raise counts from this month; what was worked before stays at the old pay", () => {
  const raised = newTerms(T(), "18000", "2026-10-01", "2026-12-27");
  assert.deepEqual(raised.past, [{ until: "2026-11", salary: "15000" }]);
  assert.equal(salaryDue(raised, undefined, [], "2027-01-10").duePaise, 1500000 * 2 + 1800000);
  // Put right again the same month: the old months keep the pay they had.
  assert.deepEqual(newTerms(raised, "17000", "2026-10-01", "2026-12-28").past, raised.past);
  assert.deepEqual(newTerms(T({ since: "2026-12-05" }), "16000", "2026-12-05", "2026-12-27").past, []);
});

const crew = [{ id: "m", name: "Mahesh", role: "driver", vehicleId: "V1" }, { id: "k", name: "Raju", role: "khalasi", vehicleId: "V1" }];
test("a truck's pay goes to its only driver", () => {
  assert.equal(onlyDriver(crew, "V1"), "m"); assert.equal(onlyDriver(crew, "V2"), ""); assert.equal(onlyDriver(crew, ""), "");
  assert.equal(onlyDriver([...crew, { id: "n", name: "N", role: "driver", vehicleId: "V1" }], "V1"), "");
  assert.equal(wageOf("Vehicle / Driver pay"), "salary"); assert.equal(wageOf("Shop expenses / Staff salary"), "salary"); assert.equal(wageOf("Vehicle / Toll"), null);
  assert.deepEqual(staffTags("m", "Vehicle / Driver pay"), ["staff:m", "pay:salary"]); assert.deepEqual(staffTags("m", "Vehicle / Toll"), ["staff:m"]);
});
test("a corrected entry moves to its new truck and person, and nothing else is lost", () => {
  const tags = ["book:shop", "prof:t", "veh:V1", "cust:c", "con:9", "staff:m", "pay:salary"]; const pay = "Vehicle / Driver pay";
  assert.deepEqual(retag(tags, { vehicleId: "V1", staffId: "m", category: pay, wasCategory: pay }), tags);
  assert.deepEqual(retag(tags, { vehicleId: "V2", staffId: "n", category: pay, wasCategory: pay }), ["book:shop", "prof:t", "veh:V2", "staff:n", "pay:salary"]);
  assert.deepEqual(retag(tags, { vehicleId: "V1", staffId: "m", category: "Vehicle / Toll", wasCategory: pay }), ["book:shop", "prof:t", "veh:V1", "cust:c", "con:9", "staff:m"]);
  // A customer that did not come with a monthly arrangement stays.
  assert.deepEqual(retag(["veh:V1", "cust:c"], { vehicleId: "", staffId: "", category: null, wasCategory: null }), ["cust:c"]);
});
test("pay written on the truck's entry settles the due, and home says what is left", () => {
  const e = { id: "1", type: "expense", amount: 1500000, occurredAt: "2026-12-05T06:00:00.000Z", tags: ["book:shop", "veh:V1", "staff:m", "pay:salary"] };
  assert.equal(dueOf({ id: "m", ...T() }, {}, [e], "2026-12-27").duePaise, 1500000);
  const file = (n: string) => (n === "staff.json" ? [{ id: "m", salary: "15000", since: "2026-10-01" }, { id: "x", salary: "9000", since: "2026-10-01", removed: true }] : null);
  assert.deepEqual(needsOf("transport", file, [e], {}, "2026-12-27").find((n) => n.key === "salary"), { key: "salary", tone: "bad", tab: "Attendance", count: 1, paise: 1500000 });
  assert.equal(needsOf("transport", file, [e], {}, "2026-12-27", "2026-11-01").some((n) => n.key === "salary"), false);
});
