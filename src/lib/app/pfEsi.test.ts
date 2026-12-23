import { test } from "node:test";
import assert from "node:assert/strict";
import { depositBy, ESI, parseSettings, PF, sheet, sheetRow, type StaffWages } from "./pfEsi.ts";

/* The same cases as the app's features/staff/__tests__/pfEsi.test.ts: the two must agree to the rupee. */
const wages = (over: Partial<StaffWages> = {}): StaffWages => ({ id: "s1", name: "Ravi", salaryPaise: 2000000, earnedPaise: 2000000, paidDays: 31, ...over });
const on = (pf: boolean, esi: boolean, over: Record<string, unknown> = {}) => parseSettings({ staff: { s1: { pf, esi } }, ...over });

test("PF: 12% of PF wages each side, 8.33% of it to pension, on wages up to the ceiling", () => {
  assert.equal(PF.ceilingPaise, 2500000);
  const r = sheetRow(wages(), on(true, false));
  // Rs 20,000 salary, half is basic: PF wages Rs 10,000.
  assert.deepEqual([r.pfWagesPaise, r.pfEmployeePaise, r.epsPaise, r.pfEmployerPaise, r.edliPaise], [1000000, 120000, 83300, 36700, 5000]);
  assert.equal(r.netPaise, 2000000 - 120000);
  // Rs 80,000 salary: PF wages stop at the ceiling of Rs 25,000.
  const high = sheetRow(wages({ salaryPaise: 8000000, earnedPaise: 8000000 }), on(true, false));
  assert.deepEqual([high.pfWagesPaise, high.pfEmployeePaise, high.epsPaise], [2500000, 300000, 208300]);
});

test("ESI: 0.75% and 3.25% of what was earned, rounded up; not above Rs 21,000; the worker's share waived on a low daily wage", () => {
  assert.equal(ESI.ceilingPaise, 2100000);
  const r = sheetRow(wages(), on(false, true));
  assert.deepEqual([r.esiEmployeePaise, r.esiEmployerPaise, r.esiAbove], [15000, 65000, false]);
  const above = sheetRow(wages({ salaryPaise: 2200000, earnedPaise: 2200000 }), on(false, true));
  assert.deepEqual([above.esiEmployeePaise, above.esiEmployerPaise, above.esiAbove], [0, 0, true]);
  const low = sheetRow(wages({ salaryPaise: 500000, earnedPaise: 500000 }), on(false, true));
  assert.deepEqual([low.esiEmployeePaise, low.esiEmployerPaise], [0, 16300]);
});

test("the month's sheet: what to deposit and by when", () => {
  const s = sheet([wages(), wages({ id: "s2", name: "Not covered" })], on(true, true));
  assert.equal(s.rows.length, 2);
  assert.equal(s.pfDepositPaise, 120000 + 36700 + 83300 + 5000 + 50000);   // both shares, EDLI, and the Rs 500 minimum for administration
  assert.equal(s.esiDepositPaise, 15000 + 65000);
  assert.equal(s.netPaise, 2000000 - 120000 - 15000 + 2000000);
  assert.equal(s.costPaise, 4000000 + 36700 + 83300 + 5000 + 50000 + 65000);
  assert.deepEqual([depositBy("2026-12"), depositBy("2026-03")], ["2027-01-15", "2026-04-15"]);
});

test("reads the app's settings and falls back when they are odd", () => {
  assert.deepEqual(parseSettings(null), { basicPercent: 50, ceilingPaise: 2500000, staff: {} });
  assert.deepEqual(parseSettings({ basicPercent: 60, ceilingPaise: 1500000, staff: { a: { pf: true }, b: "x" } }), { basicPercent: 60, ceilingPaise: 1500000, staff: { a: { pf: true, esi: false } } });
  assert.equal(parseSettings({ basicPercent: 0, ceilingPaise: -1 }).basicPercent, 50);
});
