import assert from "node:assert/strict";
import { test } from "node:test";

import { alsoSaid, flowOf, nextStep, readAnswer, stepsOf, whichStep, yesNo, type TalkCtx } from "./core/talk.ts";
import { spokenTalkAsk, spokenTalkValue } from "./core/spokenTalk.ts";
import { TALK_WORDS } from "./talkWords.ts";

const ctx: TalkCtx = {
  today: "2026-12-29", now: "18:00", vehicles: [{ id: "v1", number: "BR26GC0847" }, { id: "BR01AB1234", number: "BR01AB1234" }].map((v) => ({ ...v, id: v.number })), customers: [{ id: "c1", name: "Ramesh Traders" }],
  staff: [{ id: "s1", name: "Mahesh Yadav", role: "driver", vehicleId: "BR26GC0847" }], categories: { in: [{ name: "Trips / Freight", said: ["Freight", "भाड़ा"] }], out: [{ name: "Vehicle / Toll", said: ["Toll", "टोल"] }] }, openTrips: [],
};
test("S149: the first words say what is being written, and what was said is not asked again", () => {
  const f = flowOf("कल 300 खर्चा टोल नकद", ctx, true);
  assert.equal(f?.flow, "money"); assert.deepEqual(f?.said, { side: "out", day: "2026-12-28", amountPaise: 30000, category: { name: "Vehicle / Toll" }, way: "cash" });
  assert.equal(nextStep("money", f?.said ?? {}, { askTruck: true }), "truck");
  assert.equal(flowOf("Mahesh ko 2000 advance", ctx, true)?.flow, "staff"); assert.equal(flowOf("Ramesh ko 500 udhaar diya", ctx, true)?.flow, "khata"); assert.equal(flowOf("namaste", ctx, true), null);
});
test("S149: one answer to one question", () => {
  assert.deepEqual(readAnswer("vehicle", "847", {}, ctx), { ok: true, patch: { vehicleId: "BR26GC0847" } });
  assert.deepEqual(readAnswer("from", "गया से पटना", {}, ctx), { ok: true, patch: { from: "गया", to: "पटना" } });
  assert.equal(yesNo("haan sahi hai"), "yes"); assert.equal(yesNo("नहीं"), "no"); assert.equal(yesNo("500"), null);
  assert.deepEqual(whichStep("doosra galat hai 600", ["side", "amount"]), { step: "amount", rest: "600" });
  assert.equal(alsoSaid("money", "amount", "500 cash", { side: "out" }, ctx).way, "cash");
});
test("S149: every question of the website's flows has its words and its voice", () => {
  for (const flow of ["trip", "khata", "money", "staff", "close", "attend", "milk"] as const) for (const s of stepsOf(flow, { freightPaise: 1, what: "back", side: "out", pay: "salary" }, { askTruck: true, byFat: true, twoMilks: true })) {
    for (const l of ["en", "hn", "hi"] as const) { assert.ok(TALK_WORDS[l].q[s], `${l} ${s}`); assert.ok(TALK_WORDS[l].label[s], `${l} ${s}`); }
    const ask = spokenTalkAsk(s, {}); assert.ok(ask.hi && ask.en, s); assert.ok(!/undefined|NaN/.test(spokenTalkValue(s, {}).hi), s);
  }
});
