import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { formatPaise } from "../gst/money.ts";
import { calculateEmi } from "./finance.ts";
import { gratuity, GRATUITY_CEILING_PAISE } from "./gratuity.ts";
import { absoluteReturnBp, cagrBp, lumpsumPath, lumpsumValuePaise } from "./growth.ts";
import { hraExemption } from "./hra.ts";
import { loanEligibility } from "./loan-eligibility.ts";
import { schemeSchedule } from "./small-savings.ts";
import { averageBuy, positionAt } from "./stock-average.ts";

const r = (paise: number) => formatPaise(paise, true);
const rupees = (n: number) => n * 100;

test("Lumpsum: ₹1 lakh at 12% for 10 years, and the yearly path ends on the same value", () => {
  assert.equal(r(lumpsumValuePaise(rupees(100000), 1200, 10)), "₹3,10,584.82");
  assert.equal(r(lumpsumValuePaise(rupees(100000), 0, 10)), "₹1,00,000.00");
  const path = lumpsumPath(rupees(100000), 1200, 10);
  assert.equal(path.length, 10);
  assert.equal(r(path[0]!), "₹1,12,000.00");
  assert.equal(path.at(-1), lumpsumValuePaise(rupees(100000), 1200, 10));
});

test("CAGR: doubling in 5 years is 14.87%; months count as part of a year; under a year is refused", () => {
  assert.equal(cagrBp(rupees(100000), rupees(200000), 60), 1487);
  assert.equal(cagrBp(rupees(100000), rupees(150000), 24), 2247);
  assert.equal(cagrBp(rupees(100000), rupees(150000), 120), 414);
  assert.equal(cagrBp(rupees(100000), rupees(150000), 18), 3104); // 1.5^(1/1.5) − 1
  assert.equal(cagrBp(rupees(100000), rupees(80000), 24), -1056); // a fall gives a negative rate
  assert.equal(cagrBp(rupees(100000), rupees(100000), 36), 0);
  assert.equal(cagrBp(rupees(100000), rupees(200000), 11), null);
  assert.equal(cagrBp(0, rupees(200000), 60), null);
  assert.equal(absoluteReturnBp(rupees(100000), rupees(200000)), 10000);
  assert.equal(absoluteReturnBp(rupees(100000), rupees(80000)), -2000);
});

test("PPF: ₹1.5 lakh a year at 7.1% for 15 years, deposited by 5 April", () => {
  const s = schemeSchedule({ yearlyDepositPaise: rupees(150000), rateBp: 710, depositYears: 15, totalYears: 15, timing: "yearly" });
  assert.equal(s.rows.length, 15);
  assert.equal(r(s.rows[0]!.interestPaise), "₹10,650.00");
  assert.equal(r(s.rows[0]!.balancePaise), "₹1,60,650.00");
  assert.equal(r(s.depositedPaise), "₹22,50,000.00");
  // Closed form: D × (1 + i) × ((1 + i)^15 − 1) ÷ i, to within a rupee of the yearly rounding
  const closed = 150000 * 1.071 * ((Math.pow(1.071, 15) - 1) / 0.071);
  assert.ok(Math.abs(s.maturityPaise / 100 - closed) < 1, `${s.maturityPaise / 100} vs ${closed}`);
  assert.equal(Math.round(s.maturityPaise / 100), 4068209);
  assert.equal(s.maturityPaise, s.depositedPaise + s.interestPaise);
});

test("PPF: monthly deposits earn 6.5 months of interest in their first year, so less than a 5 April deposit", () => {
  const monthly = schemeSchedule({ yearlyDepositPaise: rupees(120000), rateBp: 710, depositYears: 15, totalYears: 15, timing: "monthly" });
  const yearly = schemeSchedule({ yearlyDepositPaise: rupees(120000), rateBp: 710, depositYears: 15, totalYears: 15, timing: "yearly" });
  // ₹10,000 a month: 10,000 × 7.1% ÷ 12 × (12 + 11 + … + 1) = ₹4,615
  assert.equal(r(monthly.rows[0]!.interestPaise), "₹4,615.00");
  assert.equal(r(yearly.rows[0]!.interestPaise), "₹8,520.00");
  assert.ok(monthly.maturityPaise < yearly.maturityPaise);
});

test("Sukanya Samriddhi: deposits stop after 15 years, interest runs for 21", () => {
  const s = schemeSchedule({ yearlyDepositPaise: rupees(150000), rateBp: 820, depositYears: 15, totalYears: 21, timing: "yearly" });
  assert.equal(s.rows.length, 21);
  assert.equal(s.rows[14]!.depositPaise, rupees(150000));
  assert.equal(s.rows[15]!.depositPaise, 0);
  assert.equal(r(s.depositedPaise), "₹22,50,000.00");
  const at15 = 150000 * 1.082 * ((Math.pow(1.082, 15) - 1) / 0.082);
  assert.ok(Math.abs(s.rows[14]!.balancePaise / 100 - at15) < 1);
  assert.ok(Math.abs(s.maturityPaise / 100 - at15 * Math.pow(1.082, 6)) < 2);
  // Each later year's interest is the rate on the opening balance
  assert.equal(s.rows[20]!.interestPaise, Math.round((s.rows[19]!.balancePaise * 820) / 10000));
});

test("Loan eligibility: the EMI formula turned around gives back the loan", () => {
  // ₹10 lakh at 8.5% for 20 years has an EMI of ₹8,678.23 (see the prepayment tests)
  const emi = calculateEmi({ principal: 1000000, annualRatePct: 8.5, months: 240 }).emi;
  const e = loanEligibility({ incomePaise: Math.round(emi * 100) * 2, existingEmiPaise: 0, shareBp: 5000, rateBp: 850, months: 240 });
  assert.equal(r(e.availableEmiPaise), "₹8,678.23");
  assert.ok(Math.abs(e.loanPaise - rupees(1000000)) < rupees(1), String(e.loanPaise));
  assert.equal(e.totalPayablePaise, e.availableEmiPaise * 240);
  assert.equal(e.totalInterestPaise, e.totalPayablePaise - e.loanPaise);
});

test("Loan eligibility: existing EMIs reduce the room, never below zero; 0% is EMI × months", () => {
  const a = loanEligibility({ incomePaise: rupees(80000), existingEmiPaise: rupees(12000), shareBp: 4000, rateBp: 900, months: 240 });
  assert.equal(r(a.emiLimitPaise), "₹32,000.00");
  assert.equal(r(a.availableEmiPaise), "₹20,000.00");
  const none = loanEligibility({ incomePaise: rupees(30000), existingEmiPaise: rupees(15000), shareBp: 4000, rateBp: 900, months: 240 });
  assert.deepEqual([none.availableEmiPaise, none.loanPaise, none.totalInterestPaise], [0, 0, 0]);
  const zero = loanEligibility({ incomePaise: rupees(50000), existingEmiPaise: 0, shareBp: 4000, rateBp: 0, months: 120 });
  assert.equal(r(zero.loanPaise), "₹24,00,000.00");
});

test("Gratuity: 15/26 formula, part-year over six months counts as a year", () => {
  const a = gratuity({ wagesPaise: rupees(50000), years: 10, months: 0, kind: "regular" });
  assert.equal(r(a.payablePaise), "₹2,88,461.54"); // 50,000 × 15 ÷ 26 × 10
  assert.deepEqual([a.counted, a.capped, a.meetsService], [10, false, true]);
  assert.equal(gratuity({ wagesPaise: rupees(50000), years: 7, months: 6, kind: "regular" }).counted, 7);
  assert.equal(gratuity({ wagesPaise: rupees(50000), years: 7, months: 7, kind: "regular" }).counted, 8);
  const short = gratuity({ wagesPaise: rupees(50000), years: 4, months: 8, kind: "regular" });
  assert.deepEqual([short.counted, short.meetsService], [5, false]);
});

test("Gratuity: ₹20 lakh ceiling, and fixed-term pro rata after one year", () => {
  const big = gratuity({ wagesPaise: rupees(200000), years: 30, months: 0, kind: "regular" });
  assert.equal(r(big.formulaPaise), "₹34,61,538.46");
  assert.deepEqual([big.payablePaise, big.capped], [GRATUITY_CEILING_PAISE, true]);
  const ft = gratuity({ wagesPaise: rupees(26000), years: 1, months: 6, kind: "fixed-term" });
  assert.equal(r(ft.payablePaise), "₹22,500.00"); // 26,000 × 15 ÷ 26 × 18 ÷ 12
  assert.deepEqual([ft.counted, ft.meetsService], [18, true]);
  assert.equal(gratuity({ wagesPaise: rupees(26000), years: 0, months: 11, kind: "fixed-term" }).meetsService, false);
});

test("HRA: the least of three limits decides, and the city changes only the salary limit", () => {
  // Basic ₹50,000, HRA ₹25,000, rent ₹20,000 a month
  const metro = hraExemption({ salaryPaise: rupees(50000), hraPaise: rupees(25000), rentPaise: rupees(20000), fiftyPercentCity: true });
  assert.deepEqual(
    [r(metro.receivedPaise), r(metro.rentOverTenPaise), r(metro.salarySharePaise)],
    ["₹3,00,000.00", "₹1,80,000.00", "₹3,00,000.00"],
  );
  assert.deepEqual([r(metro.exemptPaise), r(metro.taxablePaise), metro.limit], ["₹1,80,000.00", "₹1,20,000.00", "rent"]);
  // High rent: the salary limit bites, and it is lower outside the eight cities
  const high = { salaryPaise: rupees(50000), hraPaise: rupees(30000), rentPaise: rupees(40000) };
  const in8 = hraExemption({ ...high, fiftyPercentCity: true });
  const other = hraExemption({ ...high, fiftyPercentCity: false });
  assert.deepEqual([r(in8.exemptPaise), in8.limit], ["₹3,00,000.00", "salary"]);
  assert.deepEqual([r(other.exemptPaise), other.limit], ["₹2,40,000.00", "salary"]);
});

test("HRA: no rent, or rent within 10% of salary, means nothing is exempt; low HRA caps it", () => {
  const none = hraExemption({ salaryPaise: rupees(50000), hraPaise: rupees(25000), rentPaise: 0, fiftyPercentCity: true });
  assert.deepEqual([none.exemptPaise, r(none.taxablePaise)], [0, "₹3,00,000.00"]);
  const low = hraExemption({ salaryPaise: rupees(50000), hraPaise: rupees(25000), rentPaise: rupees(5000), fiftyPercentCity: true });
  assert.equal(low.exemptPaise, 0);
  const small = hraExemption({ salaryPaise: rupees(50000), hraPaise: rupees(8000), rentPaise: rupees(20000), fiftyPercentCity: false });
  assert.deepEqual([r(small.exemptPaise), small.taxablePaise, small.limit], ["₹96,000.00", 0, "received"]);
  const half = hraExemption({ salaryPaise: rupees(50000), hraPaise: rupees(25000), rentPaise: rupees(20000), fiftyPercentCity: true, months: 6 });
  assert.equal(r(half.exemptPaise), "₹90,000.00");
});

test("Stock average: total cost over total quantity, empty rows ignored", () => {
  const a = averageBuy([{ qty: 10, pricePaise: rupees(100) }, { qty: 10, pricePaise: rupees(80) }]);
  assert.deepEqual(a, { qty: 20, costPaise: rupees(1800), avgPaise: rupees(90) });
  const b = averageBuy([{ qty: 3, pricePaise: 10000 }, { qty: 0, pricePaise: 99999 }, { qty: 4, pricePaise: 10100 }]);
  assert.equal(r(b!.avgPaise), "₹100.57"); // 70,400 ÷ 7 = 10,057.14 paise
  assert.equal(averageBuy([{ qty: 0, pricePaise: 100 }]), null);
  const p = positionAt(a!, rupees(81));
  assert.deepEqual([r(p.valuePaise), p.gainPaise, p.gainBp], ["₹1,620.00", -rupees(180), -1000]);
  assert.equal(positionAt(a!, rupees(99)).gainBp, 1000);
});

test("Every tool page folder is listed in the sitemap", () => {
  const root = join(process.cwd(), "src/app");
  const sitemap = readFileSync(join(root, "sitemap.ts"), "utf8");
  const folders = readdirSync(join(root, "tools"), { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(root, "tools", d.name, "page.tsx")))
    .map((d) => d.name);
  assert.ok(folders.length >= 30, `only ${folders.length} tool folders found`);
  for (const name of folders) assert.ok(sitemap.includes(`"/tools/${name}"`), `sitemap is missing /tools/${name}`);
});
