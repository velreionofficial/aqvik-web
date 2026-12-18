import assert from "node:assert/strict";
import { test } from "node:test";

import { billHtml, billTotalPaise } from "./billPrint.ts";

test("bill total and escaping", () => {
  const bill = { number: "SB/2026-27/0002", customerName: "<script>x</script>", lines: [{ quantity: "39.100", rate: "1500" }, { amount: "100.50" }] };
  assert.equal(billTotalPaise(bill), 5865000 + 10050);
  const html = billHtml(bill, { tradeName: "Mahadev Raj Enterprises" });
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes("<script>x"));
  assert.ok(html.includes("Made with"));
});
