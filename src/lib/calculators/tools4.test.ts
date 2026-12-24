import { test } from "node:test";
import assert from "node:assert/strict";

import { formatPaise } from "../gst/money.ts";
import { APY_PENSIONS, apyChart, apyMonthly, apyPlan } from "./apy.ts";
import { epfProjection, pfSplit, PF_WAGE_CEILING_PAISE } from "./epf.ts";
import { calculateSip } from "./finance.ts";
import { fromPrices, priceForMargin, priceForMarkup, withGst } from "./margin.ts";
import { npsProjection, npsSlab } from "./nps.ts";
import { salaryBreakup, type SalaryInput } from "./salary.ts";

const r = (paise: number) => formatPaise(paise, true);
const rupees = (n: number) => n * 100;
const near = (actual: number, expected: number, within = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= within, `${actual} is not within ${within} of ${expected}`);

/* ------------------------------------------------------------------ EPF -- */

test("PF split: EPFO's own table for the ₹25,000 ceiling (employee, pension, employer's EPF)", () => {
  const split = (wages: number) => {
    const s = pfSplit(rupees(wages), "full", true);
    return [s.employeePaise / 100, s.epsPaise / 100, s.employerEpfPaise / 100];
  };
  assert.equal(PF_WAGE_CEILING_PAISE, rupees(25000));
  assert.deepEqual(split(10000), [1200, 833, 367]);
  assert.deepEqual(split(15000), [1800, 1250, 550]); // 8.33% is ₹1,249.50, a whole rupee is ₹1,250
  assert.deepEqual(split(20000), [2400, 1666, 734]);
  assert.deepEqual(split(25000), [3000, 2083, 917]);
});

test("PF split above the ceiling: pension stops at ₹2,083, and PF can be limited to ₹3,000", () => {
  const full = pfSplit(rupees(35000), "full", true);
  assert.deepEqual([full.pfWagesPaise, full.employeePaise, full.epsPaise, full.employerEpfPaise].map((p) => p / 100), [35000, 4200, 2083, 2117]);
  const capped = pfSplit(rupees(35000), "ceiling", true);
  assert.deepEqual([capped.pfWagesPaise, capped.employeePaise, capped.epsPaise, capped.employerEpfPaise].map((p) => p / 100), [25000, 3000, 2083, 917]);
  // Not in the pension scheme: the employer's whole 12% reaches EPF (EPFO's ₹35,000 row)
  const noEps = pfSplit(rupees(35000), "ceiling", false);
  assert.deepEqual([noEps.employeePaise, noEps.epsPaise, noEps.employerEpfPaise].map((p) => p / 100), [3000, 0, 3000]);
  assert.deepEqual(pfSplit(0, "full", true), { pfWagesPaise: 0, employeePaise: 0, epsPaise: 0, employerEpfPaise: 0 });
});

test("EPF: a month's credit earns from the next month, interest is added once a year", () => {
  const base = { wagesPaise: rupees(25000), openingPaise: 0, raiseBp: 0, rateBp: 825, base: "full", epsMember: true, vpfPaise: 0 } as const;
  const two = epfProjection({ ...base, years: 2 });
  // ₹3,917 a month; 3,917 × 66 × 8.25% ÷ 12 = ₹1,777.34
  assert.deepEqual([r(two.rows[0]!.interestPaise), r(two.rows[0]!.balancePaise)], ["₹1,777.00", "₹48,781.00"]);
  // (48,781 × 12 + 3,917 × 66) × 8.25% ÷ 12 = ₹5,801.77
  assert.deepEqual([r(two.rows[1]!.interestPaise), r(two.balancePaise)], ["₹5,802.00", "₹1,01,587.00"]);
  assert.deepEqual([r(two.employeePaise), r(two.employerPaise), r(two.epsPaise)], ["₹72,000.00", "₹22,008.00", "₹49,992.00"]);
  assert.equal(two.balancePaise, two.employeePaise + two.employerPaise + two.interestPaise);
  // Money already in the account earns the full rate
  const idle = epfProjection({ ...base, wagesPaise: 0, openingPaise: rupees(100000), years: 1 });
  assert.equal(r(idle.balancePaise), "₹1,08,250.00");
});

test("EPF: 30 years matches the closed form, and a raise lifts wages once a year", () => {
  const thirty = epfProjection({ wagesPaise: rupees(25000), years: 30, openingPaise: 0, raiseBp: 0, rateBp: 825, base: "full", epsMember: true, vpfPaise: 0 });
  // Each year: B × (1 + r) + M × (12 + 5.5 r), so B = M × (12 + 5.5 r) × ((1 + r)^n − 1) ÷ r
  const closed = 3917 * (12 + 5.5 * 0.0825) * ((Math.pow(1.0825, 30) - 1) / 0.0825);
  near(thirty.balancePaise / 100, closed, 30);
  assert.equal(r(thirty.balancePaise), "₹57,85,998.00");

  const raise = epfProjection({ wagesPaise: rupees(20000), years: 3, openingPaise: 0, raiseBp: 1000, rateBp: 825, base: "full", epsMember: true, vpfPaise: rupees(1000) });
  assert.deepEqual(raise.rows.map((row) => row.wagesPaise / 100), [20000, 22000, 24200]);
  // Year 1: own 2,400 + 1,000 voluntary; year 2: 2,640 + 1,100. The employer does not match the voluntary part.
  assert.deepEqual(raise.rows.map((row) => row.employeePaise / 100), [40800, 44880, 49368]);
  assert.deepEqual(raise.rows.map((row) => row.employerPaise / 100), [734 * 12, (2640 - 1833) * 12, (2904 - 2016) * 12]);
  assert.equal(raise.monthly.employeePaise, rupees(2400));
});

/* --------------------------------------------------------------- Salary -- */

const salary = (over: Partial<SalaryInput>) =>
  salaryBreakup({
    ctc: 1000000,
    basicPct: 50,
    pf: "full",
    employerPfInCtc: true,
    gratuityInCtc: true,
    variablePay: 0,
    professionalTaxMonth: 200,
    regime: "new",
    hraExempt: 0,
    other80C: 0,
    otherDeductions: 0,
    ...over,
  });

test("Salary: ₹10 lakh CTC, half of it basic, new regime", () => {
  const s = salary({});
  assert.deepEqual([s.basicYear, s.employeePfMonth, s.employerPfYear, s.gratuityYear], [500000, 5000, 60000, 24038]);
  assert.equal(s.grossYear, 915962); // 10,00,000 − 60,000 − 24,038
  assert.deepEqual([s.professionalTaxYear, s.taxYear], [2400, 0]); // taxable ₹8,40,962 is within ₹12 lakh
  assert.equal(s.inHandYear, 853562);
  near(s.inHandMonth, 71130.17);
  assert.equal(s.oldRegimeTax, 76140); // taxable 9,15,962 − 50,000 − 60,000 PF − 2,400 = 8,03,562
  assert.equal(s.basicExceedsFixed, false);
});

test("Salary: at ₹25,000 basic the ceiling changes nothing; PF and gratuity can sit outside the CTC", () => {
  const full = salary({ ctc: 600000 });
  const capped = salary({ ctc: 600000, pf: "ceiling" });
  assert.deepEqual([full.employeePfMonth, full.gratuityYear, full.grossYear], [3000, 14423, 549577]);
  assert.deepEqual(capped, full);
  near(full.inHandMonth, 42598.08);
  const bare = salary({ ctc: 600000, pf: "none", employerPfInCtc: false, gratuityInCtc: false, professionalTaxMonth: 0 });
  assert.deepEqual([bare.grossYear, bare.employeePfYear, bare.inHandYear, bare.inHandMonth], [600000, 0, 600000, 50000]);
  // The employer's share outside the CTC: nothing comes off the CTC, but the employee's 12% still does
  const outside = salary({ ctc: 600000, employerPfInCtc: false, gratuityInCtc: false });
  assert.deepEqual([outside.grossYear, outside.inHandYear], [600000, 600000 - 36000 - 2400]);
});

test("Salary: PF limited to the ceiling, and the tax a bonus adds comes off the bonus", () => {
  const s = salary({ ctc: 3000000, basicPct: 40, pf: "ceiling", variablePay: 300000 });
  assert.deepEqual([s.basicYear, s.employeePfMonth, s.gratuityYear, s.grossYear], [1200000, 3000, 57692, 2906308]);
  assert.equal(s.taxYear, 446568); // slab tax ₹4,29,392 on ₹28,31,308, plus 4% cess
  assert.equal(s.taxOnVariable, 93600); // 30% of ₹3 lakh, plus cess
  assert.equal(s.variableInHand, 206400);
  assert.equal(s.inHandYear, 2421340);
  near(s.inHandMonth, 184578.33);
  near(s.inHandMonth * 12 + s.variableInHand, s.inHandYear, 0.001);
});

test("Salary: old regime counts own PF in 80C (to ₹1.5 lakh), HRA and professional tax", () => {
  const s = salary({ ctc: 1200000, regime: "old", hraExempt: 120000, other80C: 100000, otherDeductions: 25000 });
  assert.deepEqual([s.employeePfYear, s.gratuityYear, s.grossYear], [72000, 28846, 1099154]);
  // 10,99,154 − 50,000 − 1,20,000 HRA − 1,50,000 (80C cap) − 25,000 − 2,400 = 7,51,754 → 12,500 + 20% of 2,51,754, + cess
  assert.deepEqual([s.oldRegimeTax, s.taxYear, s.newRegimeTax], [65365, 65365, 0]);
  assert.equal(s.inHandYear, 1099154 - 72000 - 2400 - 65365);
});

test("Salary: professional tax stops at ₹2,500 a year; impossible inputs are flagged", () => {
  assert.equal(salary({ professionalTaxMonth: 300 }).professionalTaxYear, 2500);
  assert.equal(salary({ professionalTaxMonth: 0 }).professionalTaxYear, 0);
  const odd = salary({ variablePay: 900000 });
  assert.equal(odd.basicExceedsFixed, true);
  assert.equal(salary({ variablePay: 99999999 }).variablePay, 915962); // never more than the gross
});

/* ------------------------------------------------------------------ NPS -- */

test("NPS: with nothing saved yet and no step-up it equals the SIP calculator", () => {
  const nps = npsProjection({ monthly: 5000, stepUpPct: 0, opening: 0, years: 30, returnPct: 10, annuitySharePct: 20, annuityRatePct: 6 });
  const sip = calculateSip({ monthlyInvestment: 5000, annualReturnPct: 10, years: 30 });
  near(nps.corpus, sip.value, 0.5);
  near(nps.corpus, 11396626.62, 0.5);
  assert.equal(nps.invested, 1800000);
  assert.equal(nps.yearly.length, 30);
  near(nps.yearly.at(-1)!.value, nps.corpus, 1e-6);
  near(nps.growth, nps.corpus - 1800000, 1e-6);
});

test("NPS: money already saved grows too, and a step-up raises the amount every 12 months", () => {
  const idle = npsProjection({ monthly: 0, stepUpPct: 0, opening: 100000, years: 1, returnPct: 12, annuitySharePct: 20, annuityRatePct: 6 });
  near(idle.corpus, 112682.5); // 1,00,000 × 1.01^12
  assert.equal(idle.invested, 100000);
  const step = npsProjection({ monthly: 5000, stepUpPct: 10, opening: 0, years: 2, returnPct: 12, annuitySharePct: 20, annuityRatePct: 6 });
  near(step.corpus, 142620.66);
  near(step.invested, 126000, 1e-6); // 5,000 × 12 + 5,500 × 12
});

test("NPS: the lump sum, the annuity and the part above the 60% tax exemption", () => {
  const input = { monthly: 5000, stepUpPct: 0, opening: 0, years: 30, returnPct: 10, annuityRatePct: 6 };
  const eighty = npsProjection({ ...input, annuitySharePct: 20 });
  near(eighty.annuityPurchase, eighty.corpus * 0.2, 1e-6);
  near(eighty.lumpSum, eighty.corpus * 0.8, 1e-6);
  near(eighty.monthlyPension, (eighty.corpus * 0.2 * 0.06) / 12, 1e-6);
  near(eighty.lumpSumAboveExempt, eighty.corpus * 0.2, 1e-6);
  const sixty = npsProjection({ ...input, annuitySharePct: 40 });
  assert.equal(sixty.lumpSumAboveExempt, 0);
  assert.equal(npsProjection({ ...input, annuitySharePct: 100 }).lumpSum, 0);
  assert.deepEqual([npsSlab(800000), npsSlab(800001), npsSlab(1200000), npsSlab(1200001)], ["small", "middle", "middle", "large"]);
});

/* ------------------------------------------------------------------ APY -- */

test("APY: the chart's corners, and the figures the Government quotes", () => {
  assert.deepEqual(APY_PENSIONS.map((p) => apyMonthly(18, p)), [42, 84, 126, 168, 210]);
  assert.deepEqual(APY_PENSIONS.map((p) => apyMonthly(40, p)), [291, 582, 873, 1164, 1454]);
  assert.deepEqual(APY_PENSIONS.map((p) => apyMonthly(25, p)), [76, 151, 226, 301, 376]);
  assert.deepEqual(APY_PENSIONS.map((p) => apyMonthly(30, p)), [116, 231, 347, 462, 577]);
  assert.deepEqual(APY_PENSIONS.map((p) => apyMonthly(35, p)), [181, 362, 543, 722, 902]);
  assert.deepEqual([apyMonthly(17, 5000), apyMonthly(41, 5000), apyMonthly(30, 2500), apyMonthly(30.5, 5000)], [null, null, null, null]);
});

test("APY: every column adds up to the published chart, and costs rise with age and pension", () => {
  const charts = APY_PENSIONS.map((p) => apyChart(p));
  assert.deepEqual(charts.map((c) => c.length), [23, 23, 23, 23, 23]);
  assert.deepEqual(charts.map((c) => c.reduce((sum, row) => sum + row.monthly, 0)), [2924, 5841, 8767, 11661, 14575]);
  for (const chart of charts) {
    for (let i = 1; i < chart.length; i += 1) assert.ok(chart[i]!.monthly > chart[i - 1]!.monthly, `age ${chart[i]!.age}`);
  }
  for (let age = 18; age <= 40; age += 1) {
    const row = APY_PENSIONS.map((p) => apyMonthly(age, p)!);
    for (let i = 1; i < row.length; i += 1) assert.ok(row[i]! > row[i - 1]!, `age ${age}`);
    // Each pension costs within a few rupees of that many times the ₹1,000 pension
    row.forEach((v, i) => assert.ok(Math.abs(v - row[0]! * (i + 1)) <= i + 1, `age ${age}, column ${i}`));
  }
  assert.deepEqual([charts[0]![0]!.years, charts[0]![22]!.years], [42, 20]);
});

test("APY: years to 60, the total paid, the nominee's corpus and the cost of waiting a year", () => {
  assert.deepEqual(apyPlan(18, 5000), { age: 18, pension: 5000, monthly: 210, years: 42, totalPaid: 105840, corpusToNominee: 850000, monthlyNextYear: 228 });
  assert.deepEqual(apyPlan(40, 1000), { age: 40, pension: 1000, monthly: 291, years: 20, totalPaid: 69840, corpusToNominee: 170000, monthlyNextYear: null });
  assert.equal(apyPlan(41, 1000), null);
});

/* --------------------------------------------------------------- Margin -- */

test("Margin and markup: the same profit is a different percentage of price and of cost", () => {
  const sale = fromPrices(rupees(80), rupees(100));
  assert.deepEqual(sale, { costPaise: 8000, pricePaise: 10000, profitPaise: 2000, marginBp: 2000, markupBp: 2500 });
  // Add 20% and then take 20% off: ₹100 → ₹120 → ₹96, a loss
  const loss = fromPrices(rupees(100), rupees(96));
  assert.deepEqual([loss.profitPaise, loss.marginBp, loss.markupBp], [-400, -417, -400]);
  assert.deepEqual(fromPrices(0, rupees(50)), { costPaise: 0, pricePaise: 5000, profitPaise: 5000, marginBp: 10000, markupBp: null });
  assert.deepEqual([fromPrices(rupees(50), 0).marginBp, fromPrices(rupees(50), 0).markupBp], [null, -10000]);
});

test("Price for a margin or a markup, and the price with GST", () => {
  assert.equal(priceForMargin(rupees(80), 2000)!.pricePaise, rupees(100)); // 80 ÷ 0.8
  assert.equal(priceForMarkup(rupees(80), 2500)!.pricePaise, rupees(100)); // 80 × 1.25
  const third = priceForMargin(rupees(100), 3333)!;
  assert.deepEqual([r(third.pricePaise), third.marginBp, third.markupBp], ["₹149.99", 3333, 4999]);
  assert.equal(priceForMargin(rupees(100), 0)!.pricePaise, rupees(100));
  assert.deepEqual([priceForMargin(rupees(100), 10000), priceForMargin(rupees(100), -1), priceForMarkup(rupees(100), -1)], [null, null, null]);
  // A 50% margin doubles the cost; a 50% markup adds half
  assert.deepEqual([priceForMargin(rupees(250), 5000)!.pricePaise, priceForMarkup(rupees(250), 5000)!.pricePaise], [rupees(500), rupees(375)]);
  assert.deepEqual([withGst(rupees(100), 1800), withGst(14999, 500), withGst(rupees(100), 0)], [rupees(118), 15749, rupees(100)]);
});
