import assert from "node:assert/strict";
import { test } from "node:test";

import { calculatorsFor, tabsFor } from "./tabs.ts";

test("S51: each kind of profile gets its own tabs", () => {
  assert.deepEqual(tabsFor("student"), ["Overview", "Entries", "Customers", "Report", "Calculators"]);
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
  assert.equal(tabsFor("driver").includes("Bills"), false);
  assert.deepEqual(tabsFor("homemaker"), tabsFor("salaried"));
  assert.deepEqual(tabsFor("pensioner"), tabsFor("salaried"));
  assert.equal(calculatorsFor("pensioner")[0]?.slug, "income-tax-calculator");
  assert.equal(calculatorsFor("homemaker").some((c) => c.slug === "gst-invoice-generator"), false);
  assert.equal(tabsFor("farmer").includes("Bills"), false);
  for (const p of ["salaried", "student", "freelance", "transport", "kirana", "general", "service", "maker"] as const) {
    assert.ok(calculatorsFor(p).length >= 5);
    assert.ok(calculatorsFor(p).every((c) => /^[a-z0-9-]+$/.test(c.slug)));
  }
});
