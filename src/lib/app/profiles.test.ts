import assert from "node:assert/strict";
import { test } from "node:test";

import { accountInProfile, inProfile, mergeDocs, parseProfiles, partyInProfile, rupeesToPaise, tagsFor, type Profile } from "./profiles.ts";

const personal: Profile = { id: "personal", packId: "salaried" };
const shop: Profile = { id: "business", packId: "kirana" };
const truck: Profile = { id: "biz-transport", packId: "transport" };
const ids = ["personal", "business", "biz-transport"];

test("entries land in the same profile as in the app", () => {
  assert.equal(inProfile(null, personal), true);
  assert.equal(inProfile(["book:shop"], shop), true);
  assert.equal(inProfile("book:shop,prof:biz-transport", truck), true);
  assert.equal(inProfile("book:shop,prof:biz-transport", shop), false);
  assert.equal(inProfile(["book:shop"], personal), false);
});

test("a new web entry is tagged for its profile", () => {
  assert.equal(tagsFor(personal), undefined);
  assert.deepEqual(tagsFor(shop), ["book:shop"]);
  assert.deepEqual(tagsFor(truck), ["book:shop", "prof:biz-transport"]);
  for (const p of [personal, shop, truck]) assert.equal(inProfile(tagsFor(p) ?? null, p), true);
});

test("accounts and customers", () => {
  assert.equal(accountInProfile("a", {}, truck, ids), true);
  assert.equal(accountInProfile("a", { a: "business" }, truck, ids), false);
  assert.equal(partyInProfile("c", {}, shop, ids), true);
  assert.equal(partyInProfile("c", {}, truck, ids), false);
  assert.equal(partyInProfile("c", { c: "biz-transport" }, truck, ids), true);
});

test("profile list from the app: hidden and malformed ones are left out", () => {
  const list = parseProfiles({ profiles: [{ id: "personal", packId: "salaried" }, { id: "biz-x", packId: "rocket" }, { id: "business", packId: "kirana", hidden: true }, { id: "../x", packId: "kirana" }] });
  assert.deepEqual(list, [{ id: "personal", packId: "salaried", name: undefined }]);
  assert.equal(parseProfiles(null), null);
});

test("merge keeps both sides' records", () => {
  assert.deepEqual(mergeDocs([{ id: "a" }], [{ id: "b" }]), [{ id: "a" }, { id: "b" }]);
  assert.deepEqual(mergeDocs({ x: 1 }, { x: 2, y: 3 }), { x: 1, y: 3 });
});

test("rupees to paise", () => {
  assert.equal(rupeesToPaise("1,250.5"), 125050);
  assert.equal(rupeesToPaise("₹ 99"), 9900);
  assert.equal(rupeesToPaise("0"), null);
  assert.equal(rupeesToPaise("12.345"), null);
  assert.equal(rupeesToPaise("abc"), null);
});

test("trips file: both sides' trips survive", () => {
  const m = mergeDocs({ nextSeq: 8, trips: [{ id: "a" }] }, { nextSeq: 9, trips: [{ id: "b" }] }) as { nextSeq: number; trips: Array<{ id: string }> };
  assert.deepEqual(m.trips.map((t) => t.id), ["a", "b"]);
  assert.equal(m.nextSeq, 9);
});

test("S48: a freelance profile is kept apart like a business; a student profile is home money", () => {
  const [home, free] = parseProfiles({ profiles: [{ id: "personal", packId: "student" }, { id: "biz-freelance", packId: "freelance" }] })! as [Profile, Profile];
  const list = [home, free];
  assert.deepEqual(list.map((p) => p.packId), ["student", "freelance"]);
  assert.deepEqual(tagsFor(free), ["book:shop", "prof:biz-freelance"]);
  assert.equal(inProfile(["book:shop", "prof:biz-freelance"], free), true);
  assert.equal(inProfile(null, home), true);
  assert.equal(tagsFor(home), undefined);
});
