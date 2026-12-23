import { test } from "node:test";
import assert from "node:assert/strict";
import { bookingMoney, datesText, orderBookings, parseBookings, statusText } from "./bookings.ts";

const b = (over: Record<string, unknown> = {}) => ({ id: "b1", number: "B-0001", kind: "room", name: "Ravi", phone: "", title: "101", from: "2026-12-22", to: "2026-12-24", amountPaise: 300000, gstRate: 5, status: "booked", ...over });

test("reads the app's bookings file and drops broken rows", () => {
  const { bookings, rooms } = parseBookings({ rooms: [{}, {}], bookings: [b(), b(), { id: "x", name: "No dates" }, b({ id: "y", to: "2026-12-01" }), b({ id: "z", kind: "villa", gstRate: 7, status: "odd" }), null] });
  assert.equal(rooms, 2);
  assert.deepEqual(bookings.map((x) => [x.id, x.kind, x.gstRate, x.status]), [["b1", "room", 5, "booked"], ["z", "event", 0, "booked"]]);
  assert.deepEqual(parseBookings(null), { bookings: [], rooms: 0 });
});

test("a booking's money follows the app's rule exactly", () => {
  const one = parseBookings({ bookings: [b()] }).bookings[0]!;
  const entries = [
    { type: "income", amount: 100000, tags: "book:shop,bkg:b1" }, { type: "income", amount: 50000, tags: ["book:shop", "bkg:b1"] },
    { type: "income", amount: 999, tags: "book:shop,bkg:b10" }, { type: "lend", amount: 777, tags: "book:shop,bkg:b10" },
  ];
  assert.deepEqual(bookingMoney(one, entries), { totalPaise: 315000, receivedPaise: 150000, balancePaise: 165000 });
  const moved = [...entries, { type: "lend", amount: 165000, tags: "book:shop,cust:p1,bkg:b1" }];
  assert.deepEqual(bookingMoney(one, moved), { totalPaise: 315000, receivedPaise: 150000, balancePaise: 0 });
  assert.deepEqual(bookingMoney({ ...one, status: "cancelled" }, entries), { totalPaise: 150000, receivedPaise: 150000, balancePaise: 0 });
  assert.deepEqual(bookingMoney({ ...one, status: "cancelled" }, moved), { totalPaise: 315000, receivedPaise: 150000, balancePaise: 0 });
  assert.equal(bookingMoney({ ...one, status: "cancelled" }, [{ type: "expense", amount: 5000, tags: "bkg:b1" }]).balancePaise, 0);
  assert.equal(bookingMoney(one, [{ type: "income", amount: 100000, tags: "bkg:b1" }, { type: "expense", amount: 100000, tags: "bkg:b1" }]).receivedPaise, 0);
});

test("rows read in plain words, open bookings first", () => {
  const list = parseBookings({ bookings: [b({ id: "old", status: "done", from: "2026-12-01", to: "2026-12-02" }), b({ id: "later", from: "2026-12-28", to: "2026-12-29" }), b({ id: "soon" }), b({ id: "ev", kind: "event", from: "2026-12-25", to: "2026-12-25", status: "running" })] }).bookings;
  assert.deepEqual(orderBookings(list).map((x) => x.id), ["soon", "ev", "later", "old"]);
  assert.equal(datesText(list[2]!), "22/12 → 24/12");
  assert.equal(datesText(list[3]!), "25/12");
  assert.equal(statusText(list[3]!), "Work going on");
  assert.equal(statusText(list[0]!), "Checked out");
});
