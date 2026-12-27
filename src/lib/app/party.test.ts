import assert from "node:assert/strict";
import { test } from "node:test";

import type { OEntry } from "./overview.ts";
import { dueChange, hisaabHtml, partyHistory } from "./party.ts";

const e = (id: string, type: string, amount: number, day: number, x: Partial<OEntry> = {}): OEntry => ({ id, type, amount, occurredAt: `2026-12-${String(day).padStart(2, "0")}T06:30:00.000Z`, borrowLendId: "p", ...x });

test("S110: a person's history ends at their due, with what is not on the page as the older balance", () => {
  const list = [e("3", "lend_repayment", 400, 9), e("1", "lend", 1000, 2), e("2", "income", 70, 5, { borrowLendId: null, tags: ["book:shop", "cust:p"] }), e("x", "lend", 5, 3, { borrowLendId: "q", tags: "cust:p" })];
  const h = partyHistory("p", list, 900);
  assert.equal(h.olderPaise, 300);
  assert.deepEqual(h.rows.map((r) => [r.entry.id, r.change, r.after]), [["3", -400, 900], ["2", 0, 1300], ["1", 1000, 1300]]);
  assert.deepEqual([h.gavePaise, h.gotPaise, h.cashPaise], [1000, 400, 70]);
  assert.deepEqual(partyHistory("none", list, 0), { rows: [], olderPaise: 0, gavePaise: 0, gotPaise: 0, cashPaise: 0 });
});

test("S110: signs are the server's", () => {
  assert.deepEqual(["lend", "borrow_repayment", "lend_repayment", "borrow", "udhaar_adjustment", "udhaar_external_borrow", "income"].map((t) => dueChange(t, 5)), [5, 5, -5, -5, -5, -5, 0]);
});

test("S110: the printed hisaab escapes what people typed", () => {
  const html = hisaabHtml({ person: "<b>Raj</b>", business: "A & Sons", netPaise: -500, older: 0, rows: [{ day: "27 Dec", detail: "<script>", change: -500, after: -500 }], words: { title: "Hisaab", date: "Date", detail: "Detail", gave: "Gave", got: "Got", due: "Due", older: "Older", print: "Print" } });
  assert.ok(!html.includes("<script>") && !html.includes("<b>Raj") && html.includes("A &amp; Sons") && html.includes("-₹5.00") && !html.includes("Older"));
});
