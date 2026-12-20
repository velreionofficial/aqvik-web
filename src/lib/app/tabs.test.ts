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
  for (const p of ["salaried", "student", "freelance", "transport", "kirana", "general", "service", "maker"] as const) {
    assert.ok(calculatorsFor(p).length >= 5);
    assert.ok(calculatorsFor(p).every((c) => /^[a-z0-9-]+$/.test(c.slug)));
  }
});
