import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";

import { segmentAt, clock } from "./audio-sync.ts";

const segs = [{ t: 0.6, text: "a" }, { t: 5, text: "b" }, { t: 9.5, text: "c" }];

test("segmentAt finds the paragraph playing at a time", () => {
  assert.equal(segmentAt(segs, 0), -1);
  assert.equal(segmentAt(segs, 0.6), 0);
  assert.equal(segmentAt(segs, 4.99), 0);
  assert.equal(segmentAt(segs, 5), 1);
  assert.equal(segmentAt(segs, 700), 2);
  assert.equal(segmentAt([], 3), -1);
});

test("clock formats minutes and seconds", () => {
  assert.equal(clock(0), "0:00");
  assert.equal(clock(65.9), "1:05");
  assert.equal(clock(-3), "0:00");
  assert.equal(clock(Number.NaN), "0:00");
});

for (const c of ["case-1", "case-2"]) {
  test(`${c} audio transcript is in order and its MP3 exists`, () => {
    const ep = JSON.parse(readFileSync(new URL(`../../content/books/digital-thug-life/${c}/audio.json`, import.meta.url), "utf8"));
    assert.ok(ep.segments.length > 20);
    for (let i = 1; i < ep.segments.length; i++) assert.ok(ep.segments[i].t > ep.segments[i - 1].t, `segment ${i} out of order`);
    assert.ok(ep.segments.at(-1).t < ep.durationSec);
    for (const s of ep.segments) assert.ok(!/\[\w+\]/.test(s.text), "voice tags must be stripped");
    const mp3 = new URL(`../../../public/audio/digital-thug-life/${c}.mp3`, import.meta.url);
    assert.ok(existsSync(mp3) && statSync(mp3).size > 1_000_000);
  });
}
