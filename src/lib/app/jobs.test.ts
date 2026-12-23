import assert from "node:assert/strict";
import { test } from "node:test";

import { deliverProblem, jobProblem, orderJobs, planAdvance, planDelivery, readJobsFile, withJobChange, withNewJob, type JobDraft } from "./jobs.ts";
import { monthPay, parseMarks, withMarkIn } from "./attendance.ts";
import { purchaseMonth, readPurchases } from "./purchases.ts";
import { gstinCheckCharacter } from "../gst/gstin.ts";

const draft: JobDraft = { date: "2026-12-20", customerId: "c1", customerName: "Ramesh", phone: "", title: "Screen", details: "", dueDate: "2026-12-22", estimate: "1500", advance: "500", accountId: "a1" };
const BOOK = ["book:shop", "prof:biz-service"];

test("a job is numbered, and its advance and balance carry the app's tags", () => {
  assert.equal(jobProblem({ ...draft, accountId: "" }), "account");
  assert.equal(jobProblem({ ...draft, advance: "2000" }), "advance");
  assert.equal(jobProblem(draft), null);
  const { next, result } = withNewJob({ nextSeq: 4, items: [] }, draft, "j1", "now");
  assert.equal(result.number, "J-0004");
  assert.equal(next.nextSeq, 5);
  assert.deepEqual(planAdvance(result, "a1", BOOK)?.tags, ["book:shop", "prof:biz-service", "cust:c1", "job:j1"]);
  assert.equal(deliverProblem(result, "400", "cash", "a1"), "final");
  assert.deepEqual(planDelivery(result, 150000, "udhaar", "", BOOK), { type: "lend", amount: 100000, borrowLendId: "c1", note: "J-0004 Screen - Ramesh", tags: ["book:shop", "prof:biz-service", "cust:c1", "job:j1"] });
  const ready = withJobChange(next, "j1", (j) => ({ ...j, status: "ready" }), "later");
  assert.equal(ready?.items[0]?.status, "ready");
  assert.equal(withJobChange(next, "nope", (j) => j, "x"), null);
  assert.equal(readJobsFile(null).nextSeq, 1);
  const late = { ...result, id: "j2", dueDate: "2026-12-01" };
  assert.deepEqual(orderJobs([result, late], "2026-12-20").map((j) => j.id), ["j2", "j1"]);
});

test("attendance gives the month's pay, half days at half", () => {
  const body = withMarkIn({ other: 1 }, "s1", "2026-12-02", "A");
  const marks = parseMarks(withMarkIn(body, "s1", "2026-12-03", "H"));
  assert.equal((withMarkIn(body, "s1", "2026-12-03", "H") as { other: number }).other, 1);
  const pay = monthPay("31,000", marks.s1, "2026-12", "2026-12-20");
  assert.equal(pay.paidDays, 29.5);
  assert.equal(pay.payablePaise, 2950000);
  assert.equal(monthPay("31000", marks.s1, "2026-12", "2026-12-01").payablePaise, 3100000); // marks after today not counted yet
});

test("purchases of a month, with the GST that can be claimed", () => {
  const rows = readPurchases({ items: [
    { id: "p1", number: "P-0001", date: "2026-12-05", supplierName: "A", supplierGstin: `10ABCDE1234F1Z${gstinCheckCharacter("10ABCDE1234F1Z")}`, mode: "cash", taxablePaise: 10000, gstPaise: 1800, totalPaise: 11800, lines: [{}] },
    { id: "p2", number: "P-0002", date: "2026-12-06", supplierName: "B", supplierGstin: "", mode: "udhaar", taxablePaise: 5000, gstPaise: 250, totalPaise: 5250, lines: [] },
    { id: "bad", date: "x" },
  ] });
  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.id, "p2");
  assert.deepEqual(purchaseMonth(rows, "2026-12"), { count: 2, totalPaise: 17050, gstPaise: 2050, claimableGstPaise: 1800, udhaarPaise: 5250 });
  // A GSTIN typed wrong earns no credit, as in the app.
  const mistyped = rows.map((r) => (r.id === "p1" ? { ...r, supplierGstin: "10ABCDE1234F1Z!" } : r));
  assert.equal(purchaseMonth(mistyped, "2026-12").claimableGstPaise, 0);
});
