import { test } from "node:test";
import assert from "node:assert/strict";
import { parseProgress } from "./progress.ts";

test("parseProgress accepts a saved entry and rejects anything else", () => {
  const ok = { caseN: 3, caseSlug: "case-3", kind: "audio", href: "/books/digital-thug-life/case-3/audio", label: "Case 3", at: 5 };
  assert.deepEqual(parseProgress(JSON.stringify(ok)), ok);
  assert.equal(parseProgress(null), null);
  assert.equal(parseProgress("{not json"), null);
  assert.equal(parseProgress(JSON.stringify({ ...ok, href: "https://evil.example" })), null);
  assert.equal(parseProgress(JSON.stringify({ ...ok, kind: "video" })), null);
  assert.equal(parseProgress(JSON.stringify({ ...ok, caseN: "3" })), null);
});
