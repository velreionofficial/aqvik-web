import assert from "node:assert/strict";
import { test } from "node:test";

import { withPurchased, withUnpurchased } from "./core/purchase.ts";
import { buyerEvent, eventKey, farmerEvent, pattiFrom, pattiMath } from "./core/patti.ts";
import { billAdjust, billInputs, billLines, canEdit, editItems, FEE_NAMESPACE, inputPaise, newItem, PATTI_NAMESPACE, profileTags, removeItem, staffEvent, timeOf, uuid5, withBusiness, withRecord, type WEntry } from "./writes.ts";
import type { Profile } from "./profiles.ts";

const shop: Profile = { id: "biz-kirana", packId: "kirana" };
const home: Profile = { id: "personal", packId: "salaried" };
const entry: WEntry = { id: "old", type: "lend", amount: 50000, accountId: null, borrowLendId: "p1", note: "Atta", occurredAt: "2026-12-20T08:00:00.000Z", tags: ["book:shop", "prof:biz-kirana", "cust:p1", "trip:t9"] };

test("S111: the once-only ids are the ones any RFC 4122 library gives, so the phone and the website agree", async () => {
  assert.equal(await uuid5("fee:p1:2026-12", FEE_NAMESPACE), "2395d0b0-2f9c-5357-9f3b-e2507909a391");
  assert.equal(await uuid5(eventKey("x1", "buyer"), PATTI_NAMESPACE), "cc87871f-99bb-58a3-95c9-8e29f7395f1c");
});

test("S111: a new entry carries its profile's tags and leaves out what it does not have", () => {
  const { event, isDeleted } = newItem({ type: "lend", amount: 100, borrowLendId: "p1", note: "", tags: ["book:shop", "cust:p1"] }, { profile: shop, id: "n", at: "a", now: "b" });
  assert.equal(isDeleted, false);
  // The server refuses an entry that does not say who made it.
  assert.equal(event.createdBy, "user"); assert.equal(removeItem(entry, "n").event.createdBy, "user");
  assert.ok(event.tags.includes("prof:biz-kirana") && event.tags.includes("cust:p1"));
  assert.equal("accountId" in event, false);
  assert.equal(profileTags(home, ["book:shop"]).includes("book:shop"), false);
});

test("S111: a correction takes the old entry's place and keeps what the form does not show", () => {
  const [now, was] = editItems(entry, { amount: 60000, borrowLendId: "p2", note: " Atta 2 ", day: "2026-12-20" }, { id: "new", now: "2026-12-27T00:00:00.000Z", today: "2026-12-27", oldDay: "2026-12-20" });
  assert.ok(now && was);
  assert.equal(was.isDeleted, true); assert.equal(was.supersededByEventId, "new"); assert.equal(was.event.id, "old"); assert.equal(was.event.amount, 50000);
  assert.equal(now.event.amount, 60000); assert.equal(now.event.note, "Atta 2"); assert.equal(now.event.occurredAt, entry.occurredAt);
  assert.deepEqual(now.event.tags, ["book:shop", "prof:biz-kirana", "cust:p2", "trip:t9"]);
  const [moved] = editItems(entry, { amount: 1, borrowLendId: "p1", note: "", day: "2026-12-19" }, { id: "n2", now: "2026-12-27T00:00:00.000Z", today: "2026-12-27", oldDay: "2026-12-20" });
  assert.equal(moved?.event.occurredAt, timeOf("2026-12-19", "2026-12-27", ""));
  assert.equal(removeItem(entry, "n").isDeleted, true);
});

test("S111: an entry that belongs to a bill, a fee or a counter sale is not changed by itself", () => {
  assert.equal(canEdit(entry), true);
  assert.equal(canEdit({ ...entry, tags: ["sbill:b1", "cust:p1"] }), false);
  assert.equal(canEdit({ ...entry, tags: ["fees"] }), false);
  assert.equal(canEdit({ ...entry, tags: ["pur:1"] }), false);
  assert.equal(canEdit({ ...entry, lineItems: [{ name: "x" }] }), false);
});

test("S111: editing a supply bill keeps what the phone wrote on a row and moves the due by the difference", () => {
  const raw = [{ id: "l1", date: "2026-12-01", material: "Chips", quantity: "30", unit: "ton", rate: "1400", amount: "42000.00", gross: "45", tare: "15", tripId: "t1", extra: { a: "b" } }, { id: "l2", date: "2026-12-02", material: "Sand", quantity: "1", amount: "500.00", extra: {} }];
  const rows = billInputs(raw);
  assert.deepEqual(rows.map(inputPaise), [4200000, 50000]);
  const same = billLines(raw, rows, () => "x");
  assert.equal(same[0]?.gross, "45"); assert.equal(same[0]?.tripId, "t1"); assert.deepEqual(same[0]?.extra, { a: "b" }); assert.equal(same[1]?.amount, "500.00");
  const next = billLines(raw, [{ ...rows[0]!, quantity: "20" }, { ...rows[1]!, id: undefined }], () => "x");
  assert.equal(next[0]?.amount, "28000.00"); assert.equal("gross" in next[0]!, false); assert.equal(next[1]?.id, "x");
  const bill = { id: "b", number: "SB-0001", customerId: "c" };
  assert.equal(billAdjust(bill, 100, 100), null);
  assert.deepEqual([billAdjust(bill, 100, 150)?.type, billAdjust(bill, 100, 150)?.amount], ["lend", 50]);
  assert.deepEqual([billAdjust(bill, 100, 0, true)?.type, billAdjust(bill, 100, 0, true)?.amount], ["lend_repayment", 100]);
});

test("S111: a record changes in its file and nothing else does; null takes it away", () => {
  const file = { nextSeq: 4, trips: [{ id: "a", x: 1 }, { id: "b" }] };
  assert.deepEqual(withRecord(file, "trips", "a", (r) => ({ ...r, x: 2 })), { nextSeq: 4, trips: [{ id: "a", x: 2 }, { id: "b" }] });
  assert.deepEqual(withRecord(file, "trips", "a", () => null), { nextSeq: 4, trips: [{ id: "b" }] });
});

test("S111: a business is added beside the others, and one taken off comes back as it was", () => {
  const one = withBusiness({ profiles: [{ id: "personal", packId: "salaried" }], activeId: "personal" }, "kirana", "Raj Kirana");
  assert.equal(one.result, "business");
  const two = withBusiness(one.next, "transport", "");
  assert.equal(two.result, "biz-transport");
  const back = withBusiness({ profiles: [{ id: "business", packId: "kirana", hidden: true, name: "Purana" }] }, "kirana", "");
  assert.equal(back.result, "business");
  assert.deepEqual((back.next as { profiles: unknown }).profiles, [{ id: "business", packId: "kirana", hidden: false, name: "Purana" }]);
});

test("S111: salary leaves an account; an advance is also owed by the person", () => {
  const words = { salary: "Salary", advance: "Advance", bhatta: "Bhatta" } as Record<string, string> as Parameters<typeof staffEvent>[5];
  const s = staffEvent("salary", { id: "r", name: "Ramesh" }, 100, "cash", "", words);
  assert.equal(s.type, "expense"); assert.equal(s.accountId, "cash"); assert.equal(s.note, "Salary - Ramesh");
  assert.equal(staffEvent("advance", { id: "r", name: "Ramesh" }, 100, "cash", "", words).borrowLendId, "r");
});

test("S111: a patti's two entries are the farmer's net and the buyer's total", () => {
  const d = { date: "2026-12-27", farmerId: "f", farmerName: "F", buyerId: "b", buyerName: "B", lines: [{ id: "1", item: "Aloo", weight: "10", unit: "quintal" as const, rate: "1000" }], commissionPercent: "5", hamali: "100", tulai: "", freight: "", otherLess: "", buyerCommissionPercent: "1", mandiFee: "50", buyerOther: "", note: "" };
  const m = pattiMath(d); assert.ok(!("problem" in m)); if ("problem" in m) return;
  assert.equal(m.farmerNetPaise, 940000); assert.equal(m.buyerTotalPaise, 1015000);
  const p = pattiFrom(d, m, "x", "P-1", "now");
  assert.equal(buyerEvent(p)?.type, "lend"); assert.equal(farmerEvent(p)?.type, "borrow");
});

test("S111: deleting a purchase takes back exactly the stock it brought", () => {
  const line = { name: "Atta", quantity: "10", unit: "KGS", rate: "30", gstRate: 5 };
  const first = withPurchased([], [line]);
  assert.equal(first[0]?.stock, "10");
  const more = withPurchased(first, [{ ...line, quantity: "2.5" }]);
  assert.equal(more[0]?.stock, "12.5"); assert.equal(more.length, 1);
  assert.equal(withUnpurchased(more, [{ ...line, quantity: "2.5" }])[0]?.stock, "10");
});
