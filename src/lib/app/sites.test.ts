import assert from "node:assert/strict";
import { test } from "node:test";

import { daysText, halfDays, parseHazri, parseSites, siteMoney, withHazriIn, workerLines, type SiteEntry } from "./sites.ts";

const sites = parseSites({ sites: [
  { id: "s1", name: "Verma house", clientId: "c1", clientName: "Verma", contract: "5,00,000", startDate: "2026-12-01", status: "running",
    workers: [{ staffId: "w1", name: "Raju", wagePaise: 60000 }, { bad: true }] },
  { name: "no id" },
] });
const site = sites[0]!;
const hazri = withHazriIn({ s1: { "2026-12-01": { w1: "P" }, junk: {} } }, "s1", "2026-12-02", "w1", "H");
const entries: SiteEntry[] = [
  { type: "lend", amount: 10000000, accountId: null, tags: "book:shop,cust:c1,site:s1" },
  { type: "income", amount: 5000000, accountId: "bank", tags: ["book:shop", "site:s1"] },
  { type: "expense", amount: 6000000, accountId: "cash", tags: "book:shop,site:s1" },
  { type: "expense", amount: 30000, accountId: "cash", tags: "book:shop,site:s1,staff:w1,pay:wage" },
  { type: "expense", amount: 999900, accountId: "cash", tags: "book:shop,site:s2" },
];

test("sites: reads sites and workers, skipping broken ones", () => {
  assert.equal(sites.length, 1);
  assert.equal(site.workers.length, 1);
  assert.equal(site.status, "running");
});

test("sites: hazri in half days, marks set and taken off", () => {
  assert.deepEqual(Object.keys(hazri.s1!), ["2026-12-01", "2026-12-02"]);
  assert.equal(halfDays(hazri, "s1", "w1"), 3);
  assert.equal(daysText(3), "1½");
  assert.equal(halfDays(withHazriIn(hazri, "s1", "2026-12-02", "w1", null), "s1", "w1"), 2);
  assert.deepEqual(parseHazri("x"), {});
});

test("sites: wages earned less paid on this site", () => {
  const line = workerLines(site, hazri, entries)[0]!;
  assert.equal(line.earnedPaise, 90000);
  assert.equal(line.paidPaise, 30000);
  assert.equal(line.duePaise, 60000);
});

test("sites: money in, out, wages owed and contract left", () => {
  const m = siteMoney(site, entries, hazri);
  assert.equal(m.billedPaise, 10000000);
  assert.equal(m.receivedPaise, 5000000);
  assert.equal(m.spentPaise, 6030000);
  assert.equal(m.labourDuePaise, 60000);
  assert.equal(m.profitPaise, 15000000 - 6030000 - 60000);
  assert.equal(m.contractLeftPaise, 50000000 - 15000000);
});
