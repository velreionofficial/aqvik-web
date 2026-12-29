import assert from "node:assert/strict";
import { test } from "node:test";

import { ALL_TABS, calculatorsFor, tabsFor, withGodowns, withOwn } from "./tabs.ts";

test("S51: each kind of profile gets its own tabs", () => {
  assert.deepEqual(tabsFor("student"), ["Overview", "Entries", "Customers", "Accounts", "Report", "Calculators"]);
  assert.equal(tabsFor("freelance")[1], "Client work");
  assert.equal(tabsFor("freelance").includes("Trips"), false);
  assert.equal(tabsFor("transport").includes("Trips"), true);
  assert.equal(tabsFor("kirana").includes("Report"), true);
  assert.equal(tabsFor("service").includes("Trips"), false);
  assert.equal(tabsFor("service")[1], "Job cards");
  assert.equal(tabsFor("kirana").includes("Purchases"), true);
  assert.equal(tabsFor("transport").includes("Attendance"), true);
  assert.equal(tabsFor("salaried").includes("Attendance"), false);
  for (const id of ["gym", "coaching", "rental"] as const) {
    assert.equal(tabsFor(id)[1], "Fees");
    assert.equal(tabsFor(id).includes("Trips"), false);
  }
  assert.equal(tabsFor("kirana").includes("Fees"), false);
  assert.equal(tabsFor("farmer")[1], "Crops");
  assert.equal(tabsFor("driver").includes("Vehicles"), true);
  assert.equal(tabsFor("hotel")[1], "Bookings");
  assert.equal(tabsFor("events")[1], "Bookings");
  assert.equal(tabsFor("kirana").includes("Bookings"), false);
  // S95: a commission agent sees his pattis; neither he nor a jeweller is shown trips or vehicles.
  assert.equal(tabsFor("aadhat")[1], "Pattis");
  assert.equal(tabsFor("kirana").includes("Pattis"), false);
  for (const id of ["aadhat", "jeweller"] as const) {
    assert.equal(tabsFor(id).includes("Trips"), false);
    assert.equal(tabsFor(id).includes("Vehicles"), false);
    assert.equal(tabsFor(id).includes("Report"), true);
  }
  assert.equal(tabsFor("jeweller").includes("Purchases"), true);
  assert.equal(tabsFor("driver").includes("Bills"), false);
  assert.deepEqual(tabsFor("homemaker"), tabsFor("salaried"));
  assert.deepEqual(tabsFor("pensioner"), tabsFor("salaried"));
  assert.equal(calculatorsFor("pensioner")[0]?.slug, "income-tax-calculator");
  assert.equal(calculatorsFor("homemaker").some((c) => c.slug === "gst-invoice-generator"), false);
  assert.equal(tabsFor("farmer").includes("Bills"), false);
  assert.deepEqual(tabsFor("thela"), ["Overview", "Entries", "Customers", "Accounts", "Report", "Calculators", "Business"]);
  for (const p of ["salaried", "student", "freelance", "transport", "kirana", "general", "service", "maker"] as const) {
    assert.ok(calculatorsFor(p).length >= 5);
    assert.ok(calculatorsFor(p).every((c) => /^[a-z0-9-]+$/.test(c.slug)));
  }
});

test("S96: a business with a godown gets a Godowns tab beside its stock; nobody else does", () => {
  assert.deepEqual(withGodowns(tabsFor("kirana"), false), tabsFor("kirana"));
  const kirana = withGodowns(tabsFor("kirana"), true);
  assert.equal(kirana[kirana.indexOf("Stock") + 1], "Godowns");
  assert.equal(kirana.length, tabsFor("kirana").length + 1);
  // No Purchases tab: it goes before Attendance.
  const dairy = withGodowns(tabsFor("dairy"), true);
  assert.equal(dairy[dairy.indexOf("Godowns") + 1], "Attendance");
  // A personal profile, a farmer or a driver keeps no godown here even if a stray file says so.
  for (const id of ["salaried", "farmer", "driver", "student"] as const) assert.deepEqual(withGodowns(tabsFor(id), true), tabsFor(id));
  // Never twice, and every tab any profile can get is a known one.
  assert.equal(withGodowns(kirana, true).filter((t) => t === "Godowns").length, 1);
  for (const t of kirana) assert.ok((ALL_TABS as readonly string[]).includes(t));
});

test("S152: a kirana has its counter and no trucks, but nothing it once wrote goes out of sight", () => {
  const tabs = tabsFor("kirana");
  assert.deepEqual(tabs, ["Overview", "Counter", "Entries", "Customers", "Purchases", "Stock", "Attendance", "Accounts", "Report", "Calculators", "Business"]);
  assert.deepEqual(withOwn(tabs, "kirana", {}), tabs);
  assert.deepEqual(withOwn(tabs, "kirana", { Vehicles: true, Trips: true, Bills: false }).slice(3, 7), ["Customers", "Trips", "Vehicles", "Purchases"]);
  assert.deepEqual(withOwn(tabsFor("dairy"), "dairy", { Trips: true }), tabsFor("dairy"));
});
