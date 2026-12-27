import assert from "node:assert/strict";
import { test } from "node:test";
import { paidTrips, paperMoney, settleDues, stillDue, tripDays, tripsHtml, tripSheets, tripTotals, type TripEntry, type TripFacts } from "./core/tripBook.ts";

const trip = (p: Partial<TripFacts> = {}): TripFacts => ({ id: "t4", number: "T-0004", date: "2026-12-28", endDate: "2026-12-29", open: false, vehicle: "BR26GC0847", customerId: "rahul", customer: "Rahul", driver: "Mahesh", khalasi: "", from: "Patna", to: "Gaya", material: "Sand", quantity: "39.5", unit: "ton", rate: "1200", rst: "", challan: "", freightPaise: 4740000, hireDuePaise: 0, ...p });
let n = 0;
const e = (type: string, paise: number, p: Partial<TripEntry> = {}): TripEntry => ({ id: `e${(n += 1)}`, type, paise, moved: type !== "lend", party: "", tags: ["trip:t4"], note: "", at: `2026-12-28T0${n % 10}:00:00Z`, day: "2026-12-28", what: "Toll", account: "Mahesh (driver)", ...p });
const credit = (id: string, paise: number, at: string, tags = [`trip:${id}`]) => e("lend", paise, { party: "rahul", tags, at });
const pay = (paise: number, at: string, tags: string[] = [], note = "") => e("lend_repayment", paise, { party: "rahul", tags, at, note });

test("S122: money taken on the customer's page reaches the trip it was for", () => {
  // The owner's own case: 47,400 on udhaar, then received from Rahul's page with no word of the trip.
  const s = tripSheets([trip()], [credit("t4", 4740000, "1"), pay(4740000, "2", ["cust:rahul"]), e("expense", 3650000)], "2026-12-30")[0];
  assert.deepEqual([s?.earnedPaise, s?.spentPaise, s?.profitPaise, s?.paidPaise, s?.duePaise], [4740000, 3650000, 1090000, 4740000, 0]);
});
test("S122: a payment written on a trip pays that trip; any other pays the oldest first; nothing is paid twice", () => {
  const rows = [credit("t1", 100, "1"), credit("t2", 100, "2"), credit("t3", 100, "3"), pay(100, "4", ["with:t3"]), pay(150, "5")];
  assert.deepEqual(paidTrips(rows).map((p) => [p.tripId, p.paise]), [["t3", 100], ["t1", 100], ["t2", 50]]);
  // An older payment that names its trip only in the note, one bigger than its trip, and another customer's.
  const more = [credit("t1", 100, "1"), credit("t2", 100, "2"), pay(130, "3", [], "Payment for T-0002"), { ...pay(500, "4"), party: "shyam" }];
  assert.deepEqual(paidTrips(more, { "T-0002": "t2" }).map((p) => [p.tripId, p.paise]), [["t2", 100], ["t1", 30]]);
});
test("S122: an old balance and a bill are paid in their turn, and a bill put right pays its own bill", () => {
  const rows = [credit("", 200, "0", ["old:due"]), credit("t1", 100, "1"), credit("", 300, "2", ["sbill:b1"]), pay(50, "3", ["sbill:b1"]), pay(250, "4")];
  assert.deepEqual(paidTrips(rows).map((p) => [p.tripId, p.paise]), [["t1", 50]]);
});
test("S122: the days of a trip count its first and last day, and a running one up to today", () => {
  assert.equal(tripDays("2026-12-28", "2026-12-28", false, "2026-12-30"), 1);
  assert.equal(tripDays("2026-12-28", "2026-12-29", false, "2026-12-30"), 2);
  assert.equal(tripDays("2026-12-30", "2027-01-02", false, "2027-01-05"), 4);
  assert.equal(tripDays("2026-12-28", "", true, "2026-12-30"), 3);
  // A trip finished before the last day was asked for: not guessed.
  assert.equal(tripDays("2026-12-28", "", false, "2026-12-30"), 0);
  const s = tripSheets([trip()], [e("income", 4740000), e("expense", 3650000)], "2026-12-30")[0];
  assert.deepEqual([s?.days, s?.perDayPaise], [2, 545000]);
});
test("S122: hire still owed is the trip's cost, freight not written is said and not counted, and the totals add up", () => {
  const sheets = tripSheets([trip({ hireDuePaise: 1000 }), trip({ id: "t5", number: "T-0005", freightPaise: 9000 })], [e("income", 5000)], "2026-12-30");
  assert.deepEqual(sheets.map((s) => [s.earnedPaise, s.profitPaise, s.unwrittenPaise]), [[5000, 4000, 4735000], [0, 0, 9000]]);
  const t = tripTotals(sheets);
  assert.deepEqual([t.trips, t.earnedPaise, t.spentPaise, t.profitPaise, t.days], [2, 5000, 1000, 4000, 4]);
});
test("S122: the paper has every line or one line a trip, and nothing typed can become code", () => {
  const sheets = tripSheets([trip({ from: "<b>Patna" })], [credit("t4", 4740000, "1"), e("expense", 450000, { note: "<script>x</script>" }), e("expense", 3200000, { what: "Diesel" })], "2026-12-30");
  const o = { lang: "en" as const, business: { name: "AQVIK" }, about: "T-0004", footer: "" };
  const full = tripsHtml(sheets, { ...o, detailed: true }); const short = tripsHtml(sheets, { ...o, detailed: false });
  for (const x of ["Diesel", "₹32,000.00", "₹36,500.00", "₹10,900.00", "₹5,450.00", "28-12-2026", "29-12-2026", "2 days", "Still to come from customer: ₹47,400.00"]) assert.ok(full.includes(x), x);
  assert.ok(!full.includes("<script>") && !full.includes("<b>Patna"));
  assert.ok(short.includes("Profit ₹10,900.00") && !short.includes("Diesel"));
  assert.equal(paperMoney(-12345678), "-₹1,23,456.78");
});
test("S124: a vehicle shows what is still to come, not all that was once on udhaar", () => {
  const veh = (id: string, paise: number, at: string, day: string, tags: string[]) => ({ ...credit(id, paise, at, tags), day });
  const work = [veh("t4", 4740000, "2", "2026-12-28", ["veh:V", "trip:t4"]), veh("", 1000, "1", "2026-11-05", ["veh:V", "mon:2026-11"]), veh("", 2000, "3", "2026-12-28", ["veh:W", "mon:2026-12"])];
  const left = (pays: TripEntry[], from?: string) => { const d = settleDues([...work, ...pays]).dues; return [stillDue(d, "veh:V", from), stillDue(d, "veh:W", from)]; };
  assert.deepEqual(left([]), [4741000, 2000]);
  // Rahul paid the trip: nothing of it is left on the truck, on this month's page or on the whole.
  assert.deepEqual(left([pay(4740000, "4", ["with:t4"])]), [1000, 2000]); assert.deepEqual(left([pay(4740000, "4", ["with:t4"])], "2026-12-01"), [0, 2000]);
  // Money that names no work pays the oldest first, and one month's rent pays that month.
  assert.deepEqual(left([pay(1500, "4")]), [4739500, 2000]); assert.deepEqual(left([pay(2000, "4", ["mon:2026-12"])]), [4741000, 0]);
});
