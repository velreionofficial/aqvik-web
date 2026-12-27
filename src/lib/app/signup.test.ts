import assert from "node:assert/strict";
import { test } from "node:test";
import { codeOk, detailsProblem, emailOf, passwordOk } from "./signup.ts";

test("S118: a new account is checked by the API's own rules before it is sent", () => {
  assert.equal(emailOf(" Raj@Mail.Com "), "raj@mail.com"); for (const v of ["9876543210", "a@b", "a b@c.d", null, 5]) assert.equal(emailOf(v), null);
  assert.ok(passwordOk("abcdefg1")); for (const v of ["abcdefgh", "12345678", "ab1", null]) assert.ok(!passwordOk(v));
  assert.ok(codeOk("012345")); for (const v of ["12345", "1234567", "12a456", 123456]) assert.ok(!codeOk(v));
  const d = { name: "Raj", email: "r@m.in", password: "abcdefg1", again: "abcdefg1", agreed: true };
  assert.equal(detailsProblem(d, "signup"), null); assert.equal(detailsProblem({ ...d, name: " " }, "signup"), "name");
  assert.equal(detailsProblem({ ...d, again: "x" }, "signup"), "same"); assert.equal(detailsProblem({ ...d, agreed: false }, "signup"), "terms");
  assert.equal(detailsProblem({ email: "r@m.in", password: "abcdefg1", again: "abcdefg1" }, "reset"), null);
});
