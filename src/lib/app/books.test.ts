import assert from "node:assert/strict";
import { test } from "node:test";

import { accountBook, bookHtml, canDelete, csv, hireDue, labelMoney, periodDays, profitLoss, within, type BookEntry } from "./books.ts";
import { emptyVehicle, papersDue, parseVehicles, vehicleProblem, withVehicle } from "./vehicles.ts";

const e = (id: string, type: string, amount: number, x: Partial<BookEntry> = {}): BookEntry => ({ id, type, amount, accountId: "a", occurredAt: `2026-12-${id.padStart(2, "0")}T06:30:00.000Z`, ...x });

test("S110: a truck's udhaar freight is counted apart from the money that came", () => {
  const T = ["book:shop", "veh:BR01"];
  const m = labelMoney([e("1", "income", 100, { tags: T }), e("2", "lend", 50, { tags: T, accountId: null }), e("3", "expense", 30, { tags: "book:shop,veh:BR01" }), e("4", "lend", 5, { tags: T }), e("5", "income", 9, { tags: ["veh:BR012"] }), e("6", "lend_repayment", 7, { tags: T, accountId: null })], "veh:BR01");
  assert.deepEqual([m.inPaise, m.creditPaise, m.outPaise, m.rows.length], [100, 50, 35, 5]);
  assert.deepEqual([hireDue({ hire: { amount: "1,200", paid: false } }), hireDue({ hire: { amount: "1200", paid: true } }), hireDue(null)], [120000, 0, 0]);
});

test("S110: periods, with the accounts' year from April", () => {
  assert.deepEqual(periodDays("year", "2026-12-27"), { from: "2026-04-01", to: "2026-12-27" });
  assert.deepEqual(periodDays("year", "2027-02-01"), { from: "2026-04-01", to: "2027-02-01" });
  assert.deepEqual(periodDays("last", "2027-01-05"), { from: "2026-12-01", to: "2026-12-31" });
  assert.deepEqual(periodDays("last", "2028-03-05").to, "2028-02-29");
  assert.deepEqual(within([e("1", "income", 1), e("9", "income", 1)], "2026-12-02", "2026-12-09").map((x) => x.id), ["9"]);
});

test("S110: profit is money earned less money spent; udhaar stands beside it", () => {
  const p = profitLoss([e("1", "income", 900, { categoryId: "income-trips-freight" }), e("2", "expense", 200, { categoryId: "expense-vehicle-toll" }), e("3", "expense", 100), e("4", "lend", 500, { accountId: null }), e("5", "lend", 70), e("6", "borrow", 40, { accountId: null })]);
  assert.deepEqual([p.incomePaise, p.expensePaise, p.profitPaise, p.soldOnCreditPaise, p.boughtOnCreditPaise], [900, 300, 600, 500, 40]);
  assert.deepEqual(p.expense.map((l) => l.name), ["Vehicle / Toll", null]);
});

test("S110: an account's book ends at the account's balance", () => {
  const b = accountBook("a", [e("3", "transfer", 200, { accountId: "b", counterAccountId: "a" }), e("1", "income", 100), e("2", "expense", 40), e("4", "transfer", 50, { counterAccountId: "b" }), e("5", "income", 9, { accountId: "b" })], 1000);
  assert.equal(b.openingPaise, 790);
  assert.deepEqual(b.rows.map((r) => [r.entry.id, r.change, r.after]), [["4", -50, 1000], ["3", 200, 1050], ["2", -40, 850], ["1", 100, 890]]);
});

test("S110: only an entry no other record depends on can be deleted here", () => {
  assert.equal(canDelete(e("1", "expense", 1, { tags: ["book:shop", "prof:t1", "veh:BR01"] })), true);
  assert.equal(canDelete(e("1", "lend", 1, { tags: ["book:shop", "cust:c", "sbill:9"] })), false);
  assert.equal(canDelete(e("1", "income", 1, { tags: "book:shop,trip:9" })), false);
  assert.equal(canDelete(e("1", "transfer", 1)), false);
});

test("S110: sheets and printed books keep typed text as text", () => {
  assert.equal(csv([["a", '=1+1', 'x "y", z', -5]]), '\uFEFFa,\'=1+1,"x ""y"", z",-5\r\n');
  const h = bookHtml({ title: "T", business: "<i>", period: "", head: ["A", "B"], right: [1], rows: [{ cells: ["<script>", "1"], bold: true }], print: "P" });
  assert.ok(!h.includes("<script>") && !h.includes("<i>") && h.includes('<td class="n">1</td>'));
});

test("S110: a vehicle is written as the app writes it, and an edit keeps what the phone has", () => {
  const d = { ...emptyVehicle(), number: "br 25 ga-1234", driverName: " Ramesh " };
  const made = withVehicle(null, d, null);
  assert.equal(made.result, "BR25GA1234");
  const v = (made.next as Array<Record<string, unknown>>)[0];
  assert.deepEqual([v?.id, v?.number, v?.wheels, v?.driverName, v?.emiUntil], ["BR25GA1234", "BR 25 GA-1234", null, "Ramesh", ""]);
  const edited = withVehicle([{ id: "X1", number: "X 1", wheels: 12, fuel: "kept" }, null], { ...d, number: "changed" }, "X1").next as Array<Record<string, unknown>>;
  assert.deepEqual([edited[0]?.number, edited[0]?.wheels, edited[0]?.fuel, edited[0]?.driverName, edited[1]], ["X 1", 12, "kept", "Ramesh", null]);
  assert.deepEqual([vehicleProblem(d, [], null), vehicleProblem(d, ["BR25GA1234"], null), vehicleProblem({ ...d, number: "abcd" }, [], null), vehicleProblem({ ...d, emiDay: "40" }, [], null)], [null, "duplicate", "number", "emi"]);
  const p = parseVehicles([{ id: "A1", insuranceUntil: "2026-12-20", permitUntil: "2027-01-06", taxUntil: "soon" }, 7])[0];
  assert.ok(p && p.number === "A1");
  assert.deepEqual(papersDue(p, "2026-12-27").map((x) => [x.key, x.daysLeft]), [["insuranceUntil", -7], ["permitUntil", 10]]);
});
