import { test } from "node:test";
import assert from "node:assert/strict";
import { position } from "./position.ts";
import { atHand, savedIn, toPayWith } from "./saved.ts";
import { accountFor } from "./speakPlans.ts";

test("S160: money in an FD or RD is apart: not at hand, not to pay with, and still the owner's own", () => {
  const cash = { id: "c", type: "cash" }; const fd = { id: "f", type: "investment_account" };
  assert.deepEqual(atHand([cash, fd]), [cash]); assert.deepEqual(savedIn([cash, fd]), [fd]);
  assert.deepEqual(toPayWith([cash, fd]), [cash]); assert.deepEqual(toPayWith([fd]), [fd]);
  assert.equal(accountFor([cash, fd], "upi"), "c");
  const p = position({ accounts: [{ type: "bank", balancePaise: 5 }, { type: "investment_account", balancePaise: 7 }], customerBalances: [], supplierDues: [], stockPaise: 0, file: { owned: [], loans: [] } });
  assert.deepEqual(p.have.map((l) => [l.label, l.paise]), [["Bank and UPI", 5], ["In FD / RD and savings", 7]]); assert.equal(p.ownPaise, 12);
});
