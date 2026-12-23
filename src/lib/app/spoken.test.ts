import assert from "node:assert/strict";
import { test } from "node:test";

import { hasVoiceFor, localeOf, spokenNumber, spokenOverview, spokenRupees, voiceFrom } from "./spoken.ts";

test("numbers are said the Indian way, whatever the browser voice", () => {
  assert.equal(spokenNumber(4500, "hi"), "4 हज़ार 500");
  assert.equal(spokenNumber(150500, "hi"), "1 लाख 50 हज़ार 500");
  assert.equal(spokenNumber(12345678, "en"), "1 crore 23 lakh 45 thousand 678");
  assert.equal(spokenNumber(100000, "en"), "1 lakh");
  assert.equal(spokenNumber(100005, "en"), "1 lakh 5");
  assert.equal(spokenNumber(0, "hi"), "शून्य");
  assert.equal(spokenNumber(-4500, "en"), "4 thousand 500");
  assert.equal(spokenNumber(Number.NaN, "en"), "zero");
});

test("rupees are said, and paise only when there are some", () => {
  assert.equal(spokenRupees(450000, "hi"), "4 हज़ार 500 रुपये");
  assert.equal(spokenRupees(100, "hi"), "1 रुपया");
  assert.equal(spokenRupees(150, "en"), "1 rupee 50 paise");
  assert.equal(spokenRupees(0, "en"), "zero rupees");
});

test("the Overview is said in the page's order, with the same figures", () => {
  const s = spokenOverview({ balancePaise: 1250000, monthInPaise: 5000000, monthOutPaise: 3800000 });
  assert.equal(s.hi, "आपके पास कुल 12 हज़ार 500 रुपये हैं। इस महीने 50 हज़ार रुपये आए, 38 हज़ार रुपये गए, और 12 हज़ार रुपये बचे।");
  assert.equal(s.en, "You have 12 thousand 500 rupees in all. This month 50 thousand rupees came in, 38 thousand rupees went out, and 12 thousand rupees is left.");
});

test("it says so plainly when more went out than came in, or nothing is written", () => {
  const over = spokenOverview({ balancePaise: -50000, monthInPaise: 1000000, monthOutPaise: 1300000 });
  assert.ok(over.en.includes("short by 500 rupees"));
  assert.ok(over.en.includes("That is 3 thousand rupees more than came in."));
  const empty = spokenOverview({ balancePaise: 0, monthInPaise: 0, monthOutPaise: 0 });
  assert.equal(empty.en, "You have zero rupees in all. Nothing is written for this month yet.");
});

test("Hindi lines are in Devanagari and English lines are not", () => {
  const s = spokenOverview({ balancePaise: 1250000, monthInPaise: 5000000, monthOutPaise: 3800000 });
  assert.ok(/[\u0900-\u097F]/.test(s.hi) && !/[A-Za-z]/.test(s.hi));
  assert.ok(!/[\u0900-\u097F]/.test(s.en));
});

test("the voice choice and the browser's voices", () => {
  assert.equal(voiceFrom("en"), "en");
  assert.equal(voiceFrom("hi"), "hi");
  assert.equal(voiceFrom(null), "hi");
  assert.equal(localeOf("hi"), "hi-IN");
  assert.equal(hasVoiceFor([], "hi"), true);
  assert.equal(hasVoiceFor([{ lang: "en-US" }, { lang: "hi-IN" }], "hi"), true);
  assert.equal(hasVoiceFor([{ lang: "en-US" }], "hi"), false);
  assert.equal(hasVoiceFor([{ lang: "en_IN" }], "en"), true);
});
