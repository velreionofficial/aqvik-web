import { test } from "node:test";
import assert from "node:assert/strict";
import { feeRows, feesSummary, kindOfPack, parseFees, WORDS } from "./fees.ts";

const file = {
  members: [
    { partyId: "p1", name: "Aman", feePaise: 150000, since: "2026-10", active: true, label: "Morning" },
    { partyId: "p2", name: "Bina", feePaise: 80000, since: "2026-10", active: true, phone: "98" },
    { partyId: "p3", name: "Chirag", feePaise: 50000, since: "2026-10", active: true },
    { partyId: "p4", name: "Dev", feePaise: 150000, since: "2026-10", active: false },
    { partyId: "p5", name: "Esha", feePaise: 150000, since: "2026-10", active: false },
    { partyId: "p1", name: "Twice", feePaise: 1, since: "2026-10" },
    { partyId: "p6", name: "No fee", feePaise: 0, since: "2026-10" },
    { partyId: "p7", name: "Bad month", feePaise: 100, since: "soon" },
    null,
  ],
  charges: [
    { partyId: "p1", month: "2026-12", amountPaise: 150000, postedAt: "t" },
    { partyId: "p2", month: "2026-12", amountPaise: 80000 },
    { partyId: "p2", month: "2026-12", amountPaise: 80000 },
    { partyId: "p1", month: "bad", amountPaise: 1 },
  ],
};

test("reads the app's fees file and drops broken rows", () => {
  const { members, charges } = parseFees(file);
  assert.deepEqual(members.map((m) => m.partyId), ["p1", "p2", "p3", "p4", "p5"]);
  assert.equal(members[0]?.label, "Morning");
  assert.equal(members[1]?.phone, "98");
  assert.equal(charges.length, 2);
  assert.deepEqual(parseFees(null), { members: [], charges: [] });
  assert.deepEqual(parseFees("x"), { members: [], charges: [] });
});

test("shows what is really owed, those who owe first - the same order as the app", () => {
  const { members, charges } = parseFees(file);
  const rows = feeRows(members, charges, { p1: 150000, p2: 0, p5: 300000, p3: -100 }, "2026-12");
  assert.deepEqual(rows.map((r) => [r.member.name, r.state, r.pendingPaise]), [
    ["Esha", "due", 300000], ["Aman", "due", 150000], ["Chirag", "notCharged", 0], ["Bina", "clear", 0], ["Dev", "stopped", 0],
  ]);
  assert.deepEqual(feesSummary(members, charges, rows, "2026-12"), { members: 3, monthlyPaise: 280000, chargedPaise: 230000, toChargeCount: 1, duePaise: 450000, dueCount: 2 });
});

test("an empty file is an empty page", () => {
  assert.deepEqual(feeRows([], [], {}, "2026-12"), []);
  assert.deepEqual(feesSummary([], [], [], "2026-12"), { members: 0, monthlyPaise: 0, chargedPaise: 0, toChargeCount: 0, duePaise: 0, dueCount: 0 });
});

test("the words follow the kind of business", () => {
  assert.equal(kindOfPack("rental"), "rental");
  assert.equal(kindOfPack("coaching"), "coaching");
  assert.equal(kindOfPack("gym"), "gym");
  assert.equal(kindOfPack("kirana"), "gym");
  assert.equal(WORDS.rental.fee, "Rent");
  assert.equal(WORDS.coaching.people, "Students");
});
