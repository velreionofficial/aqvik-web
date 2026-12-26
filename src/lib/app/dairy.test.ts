import assert from "node:assert/strict";
import { test } from "node:test";
import { litres, monthFileName, monthRows, parseEntries, parseMembers, quantity } from "./dairy.ts";

const members = parseMembers({
  members: [
    { partyId: "c1", name: "Sharma", phone: "", direction: "sell", morningMl: 2000, eveningMl: 1000, pricing: "litre", ratePaise: 6000, fatRatePaise: 0, active: true },
    { partyId: "f1", name: "Ramu", direction: "buy", pricing: "fat", fatRatePaise: 800, active: true },
    { partyId: "c2", name: "Old", direction: "sell", active: false },
    { name: "no id" },
  ],
  bills: [{ id: "b1", partyId: "c1", from: "2026-12-01", to: "2026-12-10", ml: 5000, amountPaise: 30000 }],
});
const entries = parseEntries([
  { id: "1", partyId: "c1", date: "2026-12-05", shift: "morning", ml: 2000, fatX10: 0, amountPaise: 12000 },
  { id: "2", partyId: "c1", date: "2026-12-12", shift: "evening", ml: 1000, fatX10: 0, amountPaise: 6000 },
  { id: "3", partyId: "f1", date: "2026-12-12", shift: "morning", ml: 10000, fatX10: 65, amountPaise: 52000 },
  { bad: true },
]);

test("milk register: reads members, bills and entries, skipping broken ones", () => {
  assert.equal(members.members.length, 3);
  assert.equal(members.bills.length, 1);
  assert.equal(entries.length, 3);
  assert.equal(members.members[1]!.direction, "buy");
  assert.equal(members.members[1]!.pricing, "fat");
});

test("milk register: each member's month and what is after the last bill", () => {
  const rows = monthRows(members.members, members.bills, entries);
  assert.deepEqual(rows.map((r) => r.member.partyId), ["c1", "f1"]);
  assert.equal(rows[0]!.ml, 3000);
  assert.equal(rows[0]!.amountPaise, 18000);
  assert.equal(rows[0]!.days, 2);
  assert.equal(rows[0]!.openPaise, 6000);
  assert.equal(rows[0]!.lastBillTo, "2026-12-10");
  assert.equal(rows[1]!.openPaise, 52000);
});

test("milk register: month file name and litres", () => {
  assert.equal(monthFileName("2026-12"), "dairy-2026-12.json");
  assert.equal(litres(1500), "1.5");
  assert.equal(litres(3000), "3");
});

test("S102: cow and buffalo litres are shown apart only when both were taken", () => {
  const mixed = parseEntries([
    { id: "1", partyId: "c1", date: "2026-12-12", shift: "morning", ml: 1000, amountPaise: 6000, milk: "cow" },
    { id: "2", partyId: "c1", date: "2026-12-12", shift: "morning", ml: 500, amountPaise: 4000, milk: "buffalo", second: true },
    { id: "3", partyId: "f1", date: "2026-12-12", shift: "morning", ml: 700, amountPaise: 4000, milk: "camel" },
  ]);
  const rows = monthRows(members.members, [], mixed);
  assert.deepEqual(rows[0]!.split, { cow: "1 L", buffalo: "500 ml" });
  assert.equal(rows[0]!.ml, 1500);
  assert.equal(rows[0]!.days, 1);
  assert.equal(rows[1]!.split, undefined);
});

test("milk register: a village's pauaa is shown in grams and kilos, never added to litres", () => {
  const list = parseEntries([
    { id: "k1", partyId: "c1", date: "2026-12-05", shift: "morning", ml: 250, unit: "kg", amountPaise: 1500 },
    { id: "k2", partyId: "c1", date: "2026-12-06", shift: "morning", ml: 2000, amountPaise: 12000 },
  ]);
  const row = monthRows(members.members, [], list).find((r) => r.member.partyId === "c1")!;
  assert.equal(quantity(row), "2 L + 250 g");
  assert.equal(quantity({ ml: 1250, grams: 1250 }), "1.25 kg");
  assert.equal(quantity({ ml: 0, grams: 0 }), "0 L");
});
