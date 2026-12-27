import assert from "node:assert/strict";
import { test } from "node:test";

import { vehicleMoney, type BookEntry } from "./books.ts";
import { billedMonths, dueRentsOf, parseContracts, proRate, rentDay, rentEvent, rentKey, type Contract } from "./core/contract.ts";
import { canEdit, RENT_NAMESPACE, uuid5, type WEntry } from "./writes.ts";

const c: Contract = { id: "k1", customerId: "c1", customerName: "Verma", vehicleId: "BR25GA9505", monthlyRate: "60,000", startDate: "2026-11-16", endDate: "", note: "" };

test("S112: a month's rent has the id the phone gives it", async () => {
  assert.equal(await uuid5(rentKey("k1", "2026-12"), RENT_NAMESPACE), "57949b9e-d425-564b-bc0d-bd190a273dcf");
  assert.notEqual(rentKey("k1", "2026-12", 1), rentKey("k1", "2026-12"));
});

test("S112: a part month by its days, a finished month due, the running one not yet", () => {
  assert.equal(proRate(6000000, 15, "2026-11"), 3000000);
  assert.deepEqual(dueRentsOf(c, new Set(), "2026-12-27").map((d) => [d.month, d.days, d.amountPaise]), [["2026-11", 15, 3000000]]);
  assert.deepEqual(dueRentsOf({ ...c, endDate: "2026-12-10" }, new Set(["2026-11"]), "2026-12-27").map((d) => [d.month, d.days]), [["2026-12", 10]]);
  assert.equal(rentDay(c, "2026-11", "2026-12-27"), "2026-11-30");
});

test("S112: one entry is the customer's udhaar and the truck's earning, and marks its month", () => {
  const e = rentEvent(c, "2026-11", 3000000, "credit", "x");
  assert.deepEqual(e, { type: "lend", amount: 3000000, borrowLendId: "c1", note: "Monthly rent Nov 2026 - BR25GA9505", tags: ["book:shop", "veh:BR25GA9505", "cust:c1", "con:k1", "mon:2026-11"] });
  assert.equal(rentEvent(c, "2026-11", 1, "received", "cash").type, "income");
  assert.deepEqual([...billedMonths([{ type: "lend", amount: 1, accountId: null, tags: e.tags.join(",") }], "k1")], ["2026-11"]);
  const row = (id: string, type: string, amount: number, accountId: string | null, tags: string[]) => ({ id, type, amount, accountId, tags, occurredAt: "2026-12-01T00:00:00Z" }) as unknown as BookEntry;
  const m = vehicleMoney([row("1", "lend", 3000000, null, e.tags), row("2", "expense", 500000, "a", e.tags.slice(0, 4)), row("3", "lend_repayment", 3000000, "a", e.tags.slice(0, 3))], "BR25GA9505");
  assert.deepEqual([m.earnedPaise, m.outPaise, m.profitPaise, m.rows.length], [3000000, 500000, 2500000, 3]);
  assert.equal(canEdit({ id: "1", type: "lend", amount: 1, tags: e.tags, occurredAt: "x" } as unknown as WEntry), true);
});

test("S112: a file with rows that are not arrangements is read without them", () => {
  assert.equal(parseContracts([null, {}, { id: "a" }, "x"]).length, 1); assert.deepEqual(parseContracts(null), []);
});
