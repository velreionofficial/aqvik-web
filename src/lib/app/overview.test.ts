import assert from "node:assert/strict";
import { test } from "node:test";

import { ALL_NAMES, categoriesFor, categoryId, categoryLabel, categoryName } from "./categories.ts";
import { bars, changePercent, dayFlow, duesOf, entryEvent, entryProblem, needsOf, spending, whatsappUrl, type EntryDraft, type OEntry } from "./overview.ts";
import type { PackId } from "./profiles.ts";
import { LANGS, needWord, tabWord, WORD_KEYS, word } from "./words.ts";

const at = (day: string) => new Date(`${day}T12:00:00`).toISOString();
const e = (type: string, amount: number, day: string, extra: Partial<OEntry> = {}): OEntry => ({ id: `${type}${amount}${day}`, type, amount, occurredAt: at(day), ...extra });

test("S109: a day counts money in and out, never udhaar or transfers", () => {
  const list = [e("income", 500, "2026-12-27"), e("expense", 200, "2026-12-27"), e("lend", 900, "2026-12-27"), e("transfer", 50, "2026-12-27"), e("income", 7, "2026-12-26")];
  assert.deepEqual(dayFlow(list, "2026-12-27"), { inPaise: 500, outPaise: 200 });
  const d = bars(list, "2026-12-27", "days", (m) => m);
  assert.equal(d.length, 14);
  assert.deepEqual([d[0]?.key, d[13]?.key, d[13]?.inPaise, d[12]?.inPaise], ["2026-12-14", "2026-12-27", 500, 7]);
  assert.deepEqual(bars([], "2026-03-02", "days", (m) => m).slice(-3).map((b) => b.key), ["2026-02-28", "2026-03-01", "2026-03-02"]);
  assert.equal(bars(list, "2026-12-27", "months", (m) => m)[5]?.inPaise, 507);
});

test("S109: dues are added per person; one's advance does not hide another's due", () => {
  const p = [{ id: "a", name: "A", netPaise: 300 }, { id: "b", name: "B", netPaise: -200 }, { id: "c", name: "C", netPaise: 900 }, { id: "d", name: "D" }];
  const get = duesOf(p, "toGet");
  assert.deepEqual([get.totalPaise, get.people.map((x) => x.id)], [1200, ["c", "a"]]);
  assert.deepEqual([duesOf(p, "toGive").totalPaise, duesOf(p, "toGive").people[0]?.duePaise], [200, 200]);
});

test("S109: spending adds to the month's whole, with the rest under Other", () => {
  const list = ["Vehicle / Toll", "Vehicle / Tyres", "Vehicle / EMI"].map((n, i) => e("expense", (i + 1) * 100, "2026-12-05", { categoryId: categoryId("expense", n) }));
  const s = spending([...list, e("expense", 50, "2026-12-06"), e("expense", 999, "2026-11-06")], "2026-12", 2);
  assert.deepEqual(s.map((x) => [x.name, x.paise]), [["Vehicle / EMI", 300], ["Vehicle / Tyres", 200], [null, 150]]);
});

test("S109: categories have the app's ids and can be said in Hindi", () => {
  assert.equal(categoryId("expense", "Food & Dining"), "expense-food-dining");
  assert.equal(categoryName("expense-food-dining"), "Food & Dining");
  assert.equal(categoryName("expense-vehicle-battery"), "Vehicle battery");
  assert.equal(categoryName("3f2a-custom"), null);
  for (const n of ALL_NAMES) assert.match(categoryLabel(n, "hi"), /[\u0900-\u097F]/, n);
  for (const id of ["transport", "dairy", "kirana", "rental", "salaried", "hotel"] as PackId[]) for (const k of ["income", "expense"] as const) assert.ok(categoriesFor(id, k).length >= 2);
});

test("S109: the entry is written as the phone writes it", () => {
  const d: EntryDraft = { kind: "lent", amountPaise: 500, accountId: "", partyId: "p1", category: "" };
  const o = { id: "x", business: true, tags: ["book:shop", "prof:t1"], note: " tea ", day: "2026-12-27", today: "2026-12-27", now: "2026-12-27T05:00:00.000Z" };
  assert.equal(entryProblem(d, true), null);
  assert.equal(entryProblem(d, false), "account");
  const lent = entryEvent({ ...d, accountId: "acc" }, o);
  assert.deepEqual([lent.type, lent.borrowLendId, "accountId" in lent, lent.tags, lent.note, lent.occurredAt], ["lend", "p1", false, ["book:shop", "prof:t1", "cust:p1"], "tea", o.now]);
  const back: EntryDraft = { ...d, kind: "back", accountId: "acc" };
  assert.equal(entryProblem(back, false, 400), "tooMuch");
  // S115: a business customer's extra is their advance.
  assert.equal(entryProblem(back, true, 400), null);
  assert.equal(entryProblem(back, true, 500), null);
  assert.equal(entryEvent(back, o).accountId, "acc");
  const home = entryEvent({ kind: "expense", amountPaise: 10, accountId: "acc", partyId: "", category: "expense-groceries" }, { ...o, business: false, tags: [], day: "2026-12-20" });
  assert.deepEqual([home.categoryId, home.tags, "borrowLendId" in home, home.occurredAt.slice(0, 10)], ["expense-groceries", [], false, "2026-12-20"]);
});

test("S109: what needs the owner comes from that business's own files, and a broken file is only a missing line", () => {
  const files: Record<string, unknown> = {
    "trips.json": { trips: [{ status: "open" }, { status: "done" }, null] },
    "products.json": [{ stock: "2", minStock: "5" }, { stock: "9", minStock: "5" }, { minStock: "5" }, { stock: "0" }, null],
  };
  assert.deepEqual(needsOf("transport", (n) => files[n], [], {}, "2026-12-27").map((x) => [x.key, x.count]), [["low", 2], ["trips", 1]]);
  for (const pack of ["gym", "service", "contractor", "hotel", "dairy", "transport", "freelance", "kirana"]) assert.deepEqual(needsOf(pack, () => 7, [], {}, "2026-12-27"), []);
});

test("S109: small things", () => {
  assert.equal(changePercent(150, 100), 50);
  assert.equal(changePercent(5, 0), null);
  assert.equal(whatsappUrl("098765 43210", "Hi & bye"), "https://wa.me/919876543210?text=Hi%20%26%20bye");
  assert.equal(whatsappUrl(undefined, "x"), "https://wa.me/?text=x");
  for (const [l] of LANGS) for (const k of WORD_KEYS) assert.ok(word(l, k).length > 0);
  for (const k of WORD_KEYS) if (k !== "website") assert.match(word("hi", k), /[\u0900-\u097F]/, k);
  assert.equal(tabWord("en", "Customers", { business: false, packId: "salaried" }), "People");
  assert.equal(tabWord("hn", "Fees", { business: true, packId: "rental" }), "Kiraya");
  assert.equal(needWord("en", "trips", 1, ""), "1 trip open");
});
