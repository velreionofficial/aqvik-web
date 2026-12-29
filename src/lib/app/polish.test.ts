import assert from "node:assert/strict";
import { test } from "node:test";

import { categoryLabel } from "./categories.ts";
import { formatRupees, paperRupees } from "./profiles.ts";
import { rentNote } from "./words.ts";

test("paise are shown only when there are some; a paper always has two places", () => {
  assert.equal(formatRupees(10_000_000), "₹1,00,000");
  assert.equal(formatRupees(8_709_677), "₹87,096.77");
  assert.equal(formatRupees(1_050), "₹10.50");
  assert.equal(formatRupees(0), "₹0");
  assert.equal(paperRupees(10_000_000), "₹1,00,000.00");
});

test("the app's own rent note is said in the reader's language, anybody else's note is left alone", () => {
  assert.equal(rentNote("Monthly rent 2026-08 - BR01", "hn"), "Aug 2026 ka kiraya - BR01");
  assert.equal(rentNote("Monthly rent Aug 2026", "en"), "Monthly rent Aug 2026");
  assert.equal(rentNote("Monthly rent for the shop", "hn"), "Monthly rent for the shop");
});

test("a category is named in Hinglish as the app names it", () => {
  assert.equal(categoryLabel("Vehicle / Driver daily allowance", "hn"), "Driver bhatta");
  assert.equal(categoryLabel("Vehicle / Toll", "hn"), "Toll");
});
