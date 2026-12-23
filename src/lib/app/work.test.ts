import assert from "node:assert/strict";
import { test } from "node:test";

import { expectedReceipt, planPaidIncome, readWorkFile, withNewWork, withWorkPaid, workSummary, type WorkItem } from "./work.ts";
import { biggestSpends, dayOf, lastMonths, monthOf, monthTrend } from "./report.ts";

const draft = { date: "2026-12-01", clientId: "c1", clientName: "Acme", title: "Logo", amount: "10,000", tdsRate: 10, dueDate: "" };

test("S51: client work on the website follows the app: numbers, TDS, paid", () => {
  const first = withNewWork({ nextSeq: 3, items: [] }, draft, "w1", "now");
  assert.equal(first.result.number, "W-0003");
  assert.equal(first.result.amount, "10000");
  assert.equal(first.next.nextSeq, 4);
  assert.equal(expectedReceipt(first.result), 900000);
  const paid = withWorkPaid(first.next, "w1", 900000, "2026-12-10", "later")!;
  const job = paid.items[0]!;
  assert.deepEqual([job.status, job.tdsPaise, job.receivedPaise], ["paid", 100000, 900000]);
  assert.equal(withWorkPaid(paid, "w1", 1, "2026-12-11", "x"), null);
  const s = workSummary(paid.items, "2026-12-20");
  assert.deepEqual([s.grossPaise, s.tdsPaise, s.presumptivePaise], [1000000, 100000, 500000]);
  assert.deepEqual(planPaidIncome(first.result as WorkItem, 900000, "acc").tags, ["cust:c1", "work:w1"]);
  assert.deepEqual(readWorkFile(null), { nextSeq: 1, items: [] });
});

test("S51: the website report sums months like the app", () => {
  assert.deepEqual(lastMonths("2026-01-05", 3), ["2025-11", "2025-12", "2026-01"]);
  const entries = [
    { type: "income", amount: 500, occurredAt: "2026-12-02T10:00:00.000Z" },
    { type: "expense", amount: 200, occurredAt: "2026-12-03T10:00:00.000Z", note: "rent" },
    { type: "expense", amount: 300, occurredAt: "2026-12-04T10:00:00.000Z", note: "fees" },
    { type: "transfer", amount: 900, occurredAt: "2026-12-04T10:00:00.000Z" },
  ];
  assert.deepEqual(monthTrend(entries, ["2026-12"]), [{ month: "2026-12", inPaise: 500, outPaise: 500 }]);
  assert.deepEqual(biggestSpends(entries, "2026-12").map((e) => e.note), ["fees", "rent"]);
});

test("an entry's day and month are the LOCAL ones: 1 a.m. on the 1st is the new month, not the old", () => {
  const at = (y: number, m: number, d: number, h: number, min: number) => new Date(y, m - 1, d, h, min).toISOString();
  assert.equal(dayOf(at(2027, 1, 1, 0, 30)), "2027-01-01");
  assert.equal(monthOf(at(2027, 1, 1, 0, 30)), "2027-01");
  assert.equal(dayOf(at(2026, 12, 31, 23, 59)), "2026-12-31");
  assert.equal(dayOf("not a time"), "");
});

test("no dashboard code takes a day or a month by slicing an entry's UTC text", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../../app/app/dashboard.tsx", import.meta.url), "utf8");
  const bad = /new Date\(\)\.toISOString\(\)\.slice\(0, ?(7|10)\)|occurredAt\)?\.slice\(0, ?(7|10)\)/;
  assert.deepEqual(source.split("\n").map((line, i) => (bad.test(line) ? i + 1 : 0)).filter(Boolean), []);
});
