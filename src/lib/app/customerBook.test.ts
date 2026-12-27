import assert from "node:assert/strict";
import { test } from "node:test";
import { accountHtml, billAccount, customerAccount, money } from "./core/account.ts";
import { billHtml, paperOf } from "./billPrint.ts";
import { accountInput, asPayment, looseEnds, type BookBill, type BookTrip } from "./customerBook.ts";
import type { OEntry } from "./overview.ts";

const at = (d: string) => `2026-12-${d}T06:30:00.000Z`;
const en = (id: string, type: string, amount: number, day: string, tags: string[], o: Partial<OEntry> = {}): OEntry => ({ id, type, amount, occurredAt: at(day), tags: ["book:shop", ...tags], borrowLendId: "c", note: "", ...o });
const bill = (id: string, n: string, date: string, amount: number, o: Partial<BookBill> = {}): BookBill => ({ id, number: n, date, customerId: "c", customerName: "Sanjay", status: "issued", lines: [{ date, material: "Chips", quantity: "10", unit: "ton", amount: String(amount / 100), vehicle: "BR1" }], ...o });
// Advance 10,000 first; bill 1 of 25,000; 5,000 received; bill 2 of 8,000 written on the 20th for the 18th.
const entries = [
  en("a", "lend_repayment", 1000000, "02", ["cust:c"], { accountId: "k", note: "Payment received" }), en("b", "lend", 2500000, "05", ["cust:c", "sbill:b1"], { note: "Supply bill SB/1" }),
  en("p", "lend_repayment", 500000, "10", ["cust:c"], { accountId: "k", note: "by hand" }), en("d", "lend", 700000, "20", ["cust:c", "sbill:b2"], { note: "Supply bill SB/2" }), en("e", "lend", 100000, "21", ["cust:c", "sbill:b2"], { note: "Supply bill SB/2 edited" }),
];
const bills = [bill("b1", "SB/1", "2026-12-05", 2500000), bill("b2", "SB/2", "2026-12-18", 800000)];
const input = (e = entries, due = 1800000, b = bills, trips: BookTrip[] = []) => accountInput({ customerId: "c", duePaise: due, entries: e, bills: b, trips, account: () => "Cash", truck: (x) => x });

test("S115: supply, advance and payments are one hisaab that ends at the khata's own due", () => {
  const a = customerAccount(input(), "2026-12-01", "2026-12-27");
  assert.deepEqual([a.openingPaise, a.supplyPaise, a.otherPaise, a.receivedPaise, a.closingPaise], [0, 3300000, 0, 1500000, 1800000]);
  assert.deepEqual(a.supply.map((s) => [s.ref, s.load.date]), [["SB/1", "2026-12-05"], ["SB/2", "2026-12-18"]]);
  // From the 6th: the advance and the first bill are the previous balance.
  const later = customerAccount(input(), "2026-12-06", "2026-12-27");
  assert.deepEqual([later.openingPaise, later.supplyPaise, later.receivedPaise, later.closingPaise], [1500000, 800000, 500000, 1800000]);
  // Only an advance so far.
  assert.equal(customerAccount(input([entries[0] as OEntry], -1000000), "2026-12-01", "2026-12-27").closingPaise, -1000000);
  // What is older than the page is the previous balance, never lost.
  assert.equal(customerAccount(input(entries, 2000000), "2026-12-01", "2026-12-27").openingPaise, 200000);
});
test("S115: a bill's paper has the advance before it, and stops where the next bill starts", () => {
  const one = billAccount(input(), "b1", "2026-12-27"); const two = billAccount(input(), "b2", "2026-12-27");
  assert.deepEqual([one?.openingPaise, one?.supplyPaise, one?.receivedPaise, one?.closingPaise, one?.to], [0, 2500000, 1500000, 1000000, "2026-12-18"]);
  assert.deepEqual([two?.openingPaise, two?.supplyPaise, two?.receivedPaise, two?.closingPaise, two?.to], [1500000, 800000, 500000, 1800000, "2026-12-27"]);
  assert.equal(billAccount(input(), "gone", "2026-12-27"), null);
});
test("S115: a cancelled bill leaves nothing, and a bill that does not agree with the khata shows the khata's figure", () => {
  const off = customerAccount(input([...entries, en("x", "lend_repayment", 800000, "22", ["cust:c", "sbill:b2"])], 1000000), "2026-12-01", "2026-12-27");
  assert.deepEqual([off.supply.length, off.receivedPaise, off.closingPaise], [1, 1500000, 1000000]);
  const wrong = customerAccount(input(entries, 1800000, [bills[0] as BookBill, bill("b2", "SB/2", "2026-12-18", 700000)]), "2026-12-01", "2026-12-27");
  assert.deepEqual([wrong.supply[1]?.ref, wrong.supply[1]?.load.amountPaise, wrong.supply[1]?.load.material], ["SB/2", 800000, ""]);
});
test("S115: hire, a trip on udhaar, a discount and a cash trip each go where they belong", () => {
  const trip: BookTrip = { id: "t", number: "T-0001", date: "2026-12-03", vehicleId: "V", customerId: "c", from: "Gaya", to: "Patna", material: "Sand", quantity: "5", unit: "ton", rate: "200", freight: "1000", status: "closed", rst: "no", challan: "9" };
  const e = [en("1", "lend", 100000, "03", ["cust:c", "trip:t", "veh:V"]), en("2", "lend", 5000000, "04", ["cust:c", "con:h", "mon:2026-11", "veh:V"]), en("3", "lend_repayment", 20000, "05", ["cust:c"], { note: "Chhoot" }),
    en("4", "income", 300000, "06", ["cust:c", "trip:z"], { borrowLendId: null, accountId: "k" })];
  const a = customerAccount(input(e, 5080000, [], [trip]), "2026-12-01", "2026-12-27");
  assert.deepEqual([a.supplyPaise, a.other.map((o) => [o.kind, o.amountPaise]), a.receivedPaise, a.cashPaise, a.closingPaise], [100000, [["hire", 5000000], ["less", -20000]], 0, 300000, 5080000]);
  assert.equal(a.supply[0]?.load.place, "Gaya - Patna");
});
test("S115: the paper says each figure once, escapes what was typed and leaves out a line answered no", () => {
  const odd = [bills[0], bill("b2", "SB/2", "2026-12-18", 800000, { lines: [{ date: "2026-12-18", material: "<b>Sand", quantity: "10", unit: "ton", amount: "8000", rst: "no" }] })] as BookBill[];
  const html = accountHtml(customerAccount(input(entries, 1800000, odd), "2026-12-01", "2026-12-27"), paperOf("en", { tradeName: "Raj & Sons" }, { kind: "statement", withAccount: true, customer: { name: "<i>S" } }));
  for (const x of ["STATEMENT OF ACCOUNT", "₹33,000.00", "₹15,000.00", "₹18,000.00", "Balance due", "Raj &amp; Sons", "&lt;b&gt;Sand", "by hand"]) assert.ok(html.includes(x), x);
  assert.ok(!html.includes("<i>S") && !html.includes("<th>RST</th>") && !html.includes("Previous balance"));
  assert.ok(billHtml(bills[1] as BookBill, {}, billAccount(input(), "b2", "2026-12-27")).includes("Previous balance"));
  assert.ok(!billHtml(bills[1] as BookBill, {}).includes("Balance due"));
  assert.deepEqual([money(12345678), money(-5), money(100000), money(0)], ["₹1,23,456.78", "-₹0.05", "₹1,000.00", "₹0.00"]);
});
test("S115: what keeps the hisaab from being right is found, and put right as one entry", () => {
  const sale = en("s", "income", 400000, "12", ["cust:c", "veh:V"], { borrowLendId: null, accountId: "k", categoryId: "income-trips-freight" });
  const spot = en("t", "income", 1, "12", ["cust:c", "trip:cash"], { borrowLendId: null, accountId: "k" });
  const l = looseEnds("c", [...entries, sale, spot], [...bills, bill("b3", "SB/3", "2026-12-22", 100)], [], () => true);
  assert.deepEqual([l.sales.map((x) => x.id), l.bills.map((x) => x.id), l.trips], [["s"], ["b3"], []]);
  const [now, was] = asPayment(sale, "c", { id: "new", now: at("27"), today: "2026-12-27" });
  assert.deepEqual([now?.event.type, now?.event.borrowLendId, now?.event.accountId, now?.event.categoryId, now?.event.tags], ["lend_repayment", "c", "k", undefined, ["book:shop", "veh:V", "cust:c"]]);
  assert.deepEqual([was?.isDeleted, was?.supersededByEventId, was?.event.type], [true, "new", "income"]);
});
