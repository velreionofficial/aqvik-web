import assert from "node:assert/strict";
import { test } from "node:test";

import { accountInProfile, inProfile, merge3, mergeDocs, netInProfile, parseProfiles, partyInProfile, partyUse, rupeesToPaise, tagsFor, type Profile } from "./profiles.ts";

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

test("S97 merge3: only what this page changed is laid over the phone's newer copy", () => {
  // Business details: the page changed the phone number; meanwhile the phone changed the address and made two invoices.
  const base = { legalName: "Mahadev Traders", address: "Old road", phone: "", nextInvoiceSeq: 7, bankName: "SBI" };
  const page = { ...base, phone: "9000000001" };
  const phone = { ...base, address: "Station road", nextInvoiceSeq: 9 };
  assert.deepEqual(merge3(base, page, phone), { legalName: "Mahadev Traders", address: "Station road", phone: "9000000001", nextInvoiceSeq: 9, bankName: "SBI" });
  // The old merge wrote the page's stale address over the phone's.
  assert.equal((mergeDocs(page, phone) as { address: string }).address, "Old road");
  // Records: each side's own change, a deletion kept, both sides' additions.
  const list = [{ id: "a", v: 1 }, { id: "b", v: 1 }, { id: "c", v: 1 }];
  assert.deepEqual(merge3(list, [{ id: "a", v: 2 }, { id: "b", v: 1 }, { id: "c", v: 1 }, { id: "d", v: 1 }], [{ id: "a", v: 1 }, { id: "b", v: 5 }, { id: "e", v: 1 }]),
    [{ id: "a", v: 2 }, { id: "b", v: 5 }, { id: "d", v: 1 }, { id: "e", v: 1 }]);
  // Marks on both sides of an attendance sheet are all kept.
  assert.deepEqual(merge3({ marks: { s1: { d1: "P" } } }, { marks: { s1: { d1: "P" }, s2: { d1: "A" } } }, { marks: { s1: { d1: "P", d2: "P" } } }), { marks: { s1: { d1: "P", d2: "P" }, s2: { d1: "A" } } });
  // With no starting copy it is the old merge, which drops nothing.
  assert.deepEqual(merge3(undefined, [{ id: "a" }], [{ id: "b" }]), [{ id: "a" }, { id: "b" }]);
});

test("S105: what is lent at home is not the business's udhaar", () => {
  const home: Profile = { id: "personal", packId: "salaried" };
  const biz: Profile = { id: "business", packId: "transport" };
  const second: Profile = { id: "biz-2", packId: "kirana" };
  const all = ["personal", "business", "biz-2"];
  const both = { id: "c", netPaise: 308100, books: { home: 7000, shop: 300000, "biz-2": 1100 } };
  assert.deepEqual([home, biz, second].map((p) => netInProfile(both, p)), [7000, 300000, 1100]);
  const sohan = { id: "s", netPaise: 10000, books: { home: 10000 } };
  assert.equal(partyInProfile("s", {}, home, all, partyUse(sohan, [], home)), true);
  assert.equal(partyInProfile("s", {}, biz, all, partyUse(sohan, [], biz)), false);
  // A cash customer: nothing in the khata, but an income tagged with them.
  const cash = { id: "k", books: {} };
  const entries = [{ tags: ["book:shop", "cust:k"] }];
  assert.equal(partyInProfile("k", {}, biz, all, partyUse(cash, entries, biz)), true);
  assert.equal(partyInProfile("k", {}, home, all, partyUse(cash, entries, home)), false);
  // Nothing written yet, and a server from before this.
  assert.equal(partyInProfile("n", {}, home, all, partyUse({ id: "n", books: {} }, [], home)), true);
  assert.equal(netInProfile({ netPaise: 500 }, biz), 500);
});
