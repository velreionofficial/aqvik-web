import assert from "node:assert/strict";
import { test } from "node:test";

import { expectedReceipt, leftOf, planPaidIncome, readWorkFile, withNewWork, withoutWork, withPaid, withPaymentGone, withWorkEdited, workSummary } from "./work.ts";
import { biggestSpends, dayOf, lastMonths, monthOf, monthTrend } from "./report.ts";

const draft = { date: "2026-12-01", clientId: "c1", clientName: "Acme", title: "Logo", amount: "10,000", tdsRate: 10, dueDate: "" };

test("S51: client work on the website follows the app: numbers, TDS, paid", () => {
  const file = withNewWork({ nextSeq: 3, items: [] }, draft, "w1", "now"); const job = file.items[0]!;
  assert.deepEqual([job.number, job.amount, file.nextSeq, expectedReceipt(job)], ["W-0003", "10000", 4, 900000]);
  assert.equal(withNewWork(file, draft, "w1", "now").items.length, 1, "the same job sent twice is one job");
  const pay = { id: "p1", on: "2026-12-10", receivedPaise: 450000, rest: "later" as const, eventId: "p1" };
  const part = withPaid(file, "w1", pay, "later");
  assert.deepEqual([part.items[0]!.status, leftOf(part.items[0]!).netPaise], ["pending", 450000]);
  assert.deepEqual(withPaid(part, "w1", pay, "again"), part, "the same payment sent twice is one payment");
  assert.equal(withoutWork(part, "w1").items.length, 1, "a job with money on it stays"); assert.equal(withoutWork(file, "w1").items.length, 0);
  const paid = withPaid(part, "w1", { ...pay, id: "p2", eventId: "p2" }, "later"); const done = paid.items[0]!;
  assert.deepEqual([done.status, done.tdsPaise, done.receivedPaise], ["paid", 100000, 900000]);
  const s = workSummary(paid.items, "2026-12-20");
  assert.deepEqual([s.grossPaise, s.tdsPaise, s.presumptivePaise], [1000000, 100000, 500000]);
  assert.equal(withPaymentGone(paid, "w1", "p2", "x").items[0]!.status, "pending");
  assert.equal(withWorkEdited(part, "w1", { ...draft, amount: "4000" }, "x").items[0]!.amount, "10000", "never below what has come");
  assert.deepEqual(planPaidIncome(job, 900000, "acc").tags, ["cust:c1", "work:w1"]);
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
