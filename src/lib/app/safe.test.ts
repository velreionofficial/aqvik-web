import { test } from "node:test";
import assert from "node:assert/strict";
import { billsOf, businessOf, photoIndexOf, records, rows, text, textMap } from "./safe.ts";
import { billHtml, billTotalPaise, linePaise } from "./billPrint.ts";

const JUNK: unknown[] = [null, undefined, {}, 5, "x", true, [], { id: 7 }, { id: "ok" }, { id: "ok", name: "twice" }, { id: "ok2", name: null, number: 5, role: {}, salary: [] }];
const NOT_LISTS: unknown[] = [null, undefined, {}, "text", 42, true, { length: 3 }];

test("text shows a string or a number and nothing else", () => {
  assert.equal(text("श्री गणेश"), "श्री गणेश");
  assert.equal(text(12.5), "12.5");
  for (const v of [null, undefined, {}, [], true, NaN, Infinity, () => 1]) assert.equal(text(v), "");
});

test("a list keeps only its records; something that is not a list is an empty list", () => {
  assert.deepEqual(records(JUNK).map((r) => r.id), [undefined, 7, "ok", "ok", "ok2"]);
  for (const v of NOT_LISTS) assert.deepEqual(records(v), []);
});

test("rows are records with an id, each asked-for field as text, and an id only once", () => {
  assert.deepEqual(rows(JUNK, ["name", "number", "role", "salary"]), [
    { id: "7", name: "", number: "", role: "", salary: "" },
    { id: "ok", name: "", number: "", role: "", salary: "" },
    { id: "ok2", name: "", number: "5", role: "", salary: "" },
  ]);
  for (const v of NOT_LISTS) assert.deepEqual(rows(v, ["name"]), []);
});

test("a map keeps its text-to-text pairs only", () => {
  assert.deepEqual(textMap({ a1: "shop", a2: 5, a3: null, a4: {}, a5: "" }), { a1: "shop" });
  for (const v of [null, [], "x", 4]) assert.deepEqual(textMap(v), {});
});

test("the photo index keeps, for each entry, the files that are named", () => {
  assert.deepEqual(photoIndexOf({ e1: [{ file: "a.jpg" }, { file: 9 }, null, "x"], e2: "notalist", e3: [], e4: [{ file: "b.jpg" }] }), { e1: [{ file: "a.jpg" }], e4: [{ file: "b.jpg" }] });
  for (const v of [null, [], "x", 4]) assert.deepEqual(photoIndexOf(v), {});
});

test("business details: the shown fields become text, everything else is passed through for saving", () => {
  const b = businessOf({ legalName: 5, tradeName: {}, address: ["x"], gstin: "10ABCDE1234F1Z5", phone: null, nextInvoiceSeq: 12, settings: { a: 1 } }) as Record<string, unknown>;
  assert.deepEqual(b, { legalName: "5", tradeName: "", address: "", gstin: "10ABCDE1234F1Z5", phone: "", nextInvoiceSeq: 12, settings: { a: 1 } });
  // A good file is not changed at all (so saving it back changes nothing).
  const good = { legalName: "A", tradeName: "B", nextInvoiceSeq: 3 };
  assert.deepEqual(businessOf(good), good);
  for (const v of [null, [], "x", 4]) assert.deepEqual(businessOf(v), {});
});

test("supply bills: text fields, lines that are records, and a total that never throws", () => {
  const bills = billsOf([
    null, 5, { number: "no id" },
    { id: "b1", number: "SB-1", date: "2026-12-05", customerName: "Ravi", status: "issued", lines: [{ material: "Chips", quantity: "22.5", rate: "850", tripId: "t1" }, null, 5, { amount: "1500" }] },
    { id: "b2", number: {}, date: 7, customerName: [], status: 9, notes: null, lines: "no" },
    { id: "b1", number: "again" },
  ]);
  assert.equal(bills.length, 2);
  const [first, second] = bills as [typeof bills[number], typeof bills[number]];
  assert.deepEqual(first.lines, [{ material: "Chips", quantity: "22.5", rate: "850", tripId: "t1" }, { amount: "1500" }]);
  assert.equal(billTotalPaise(first), 22.5 * 850 * 100 + 150000);
  assert.deepEqual(second, { id: "b2", number: "", date: "7", customerName: "", notes: "", status: "9", lines: [] });
  assert.equal(billTotalPaise(second), 0);
  for (const b of bills) assert.match(billHtml(b, businessOf({ tradeName: {} })), /<table>/);
});

test("a bill's own money functions take a broken line or no lines without throwing", () => {
  assert.equal(linePaise(null as never), 0);
  assert.equal(linePaise({ amount: {} as never }), 0);
  assert.equal(billTotalPaise({ lines: "x" as never }), 0);
  assert.equal(billTotalPaise({ lines: [null as never, { quantity: "2", rate: "10" }] }), 2000);
  assert.match(billHtml({ lines: [null as never] }, {}), /TOTAL/);
});

test("the dashboard reads its files through these readers, keeps wide things inside their card, and has a safety net", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  const { fileURLToPath } = await import("node:url");
  const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
  const page = readFileSync(at("../../app/app/dashboard.tsx"), "utf8");
  // No list or map shown straight from a file.
  assert.equal(/\blist<[^>]*>\(/.test(page), false);
  assert.equal(/\?\.body \?\? \{\}\) as (Business|Record<string, (string|Array<)[^;]*);/.test(page), false);
  assert.match(page, /const business = businessOf\(/);
  assert.match(page, /const photoIndex = photoIndexOf\(/);
  assert.match(page, /const accountMap = textMap\(/);
  // A dropdown never outgrows its place (its width is its longest choice), and a card scrolls sideways inside itself.
  assert.match(page, /const input = "min-w-0 max-w-full /);
  assert.match(page, /function Card\([\s\S]{0,400}<div className="overflow-x-auto">\{children\}<\/div>/);
  // If a page still throws, /app shows its own message instead of a blank screen.
  assert.equal(existsSync(at("../../app/app/error.tsx")), true);
  assert.match(readFileSync(at("../../app/app/error.tsx"), "utf8"), /"use client"[\s\S]*reset\(\)/);
});
