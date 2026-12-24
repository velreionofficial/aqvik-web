/**
 * In-hand salary from CTC for a resident employee below 60, tax year 2026-27.
 * Amounts in whole rupees a year unless a name says "Month". The income tax
 * is the tax calculator's own (income-tax.ts) and the PF split is the EPF
 * calculator's (epf.ts), so the three tools always agree.
 *
 * Checked on 24 Dec 2026:
 * - CTC counts money the employer pays for the employee, not to him: the
 *   employer's 12% PF share and, in most offers, gratuity at 15 days' basic
 *   pay a year (basic × 15 ÷ 26 ÷ 12 a month, about 4.81%).
 * - PF: 12% of basic pay plus DA from the employee; the wage ceiling is
 *   ₹25,000 a month from 17 September 2026, and above it PF may be limited to
 *   12% of the ceiling (₹3,000).
 * - Professional tax is set by the State and cannot be more than ₹2,500 a
 *   year (Article 276(2) of the Constitution). It is deducted from salary
 *   income under the old regime only.
 * - Old regime: the employee's own PF counts towards the ₹1.5 lakh limit for
 *   80C-type savings.
 * - Tax that the variable pay adds is taken from the variable pay; the rest
 *   is spread evenly over 12 months.
 */

import { pfSplit, type PfBase } from "./epf.ts";
import { newRegime, oldRegime, type TaxInput } from "./income-tax.ts";

/** The most a State can charge one person in a year. */
export const PROFESSIONAL_TAX_YEAR_CAP = 2500;

export type PfChoice = PfBase | "none";
export type Regime = "new" | "old";

export type SalaryInput = {
  /** Cost to company for the year. */
  ctc: number;
  /** Basic pay + DA as a percentage of CTC. */
  basicPct: number;
  pf: PfChoice;
  /** The employer's PF share is counted inside the CTC. */
  employerPfInCtc: boolean;
  /** Gratuity is counted inside the CTC. */
  gratuityInCtc: boolean;
  /** Variable pay or bonus for the year, inside the CTC. */
  variablePay: number;
  professionalTaxMonth: number;
  regime: Regime;
  /** Old regime only, for the year. */
  hraExempt: number;
  other80C: number;
  otherDeductions: number;
};

export type SalaryResult = {
  basicYear: number;
  basicMonth: number;
  employeePfMonth: number;
  employeePfYear: number;
  /** The employer's 12%, whether or not it is inside the CTC. */
  employerPfYear: number;
  /** Gratuity taken out of the CTC; 0 when it is not inside it. */
  gratuityYear: number;
  /** What the employer pays to the employee before deductions. */
  grossYear: number;
  /** Variable pay actually used (never more than the gross). */
  variablePay: number;
  professionalTaxYear: number;
  /** Income tax for the year under the chosen regime. */
  taxYear: number;
  /** The part of the tax caused by the variable pay. */
  taxOnVariable: number;
  /** Income tax under each regime, on the same pay. */
  newRegimeTax: number;
  oldRegimeTax: number;
  /** A normal month: fixed pay less PF, professional tax and the tax on fixed pay. */
  inHandMonth: number;
  /** Variable pay after the tax it adds. */
  variableInHand: number;
  inHandYear: number;
  /** Basic pay is more than the fixed pay, so the inputs do not fit together. */
  basicExceedsFixed: boolean;
};

const whole = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);

export function salaryBreakup(input: SalaryInput): SalaryResult {
  const ctc = whole(input.ctc);
  const basicYear = Math.round((ctc * Math.max(0, Math.min(100, input.basicPct))) / 100);
  const basicMonthPaise = Math.round((basicYear * 100) / 12);

  const employeePfMonth = input.pf === "none" ? 0 : pfSplit(basicMonthPaise, input.pf, true).employeePaise / 100;
  const employeePfYear = employeePfMonth * 12;
  const employerPfYear = employeePfYear;
  const gratuityYear = input.gratuityInCtc ? Math.round((basicYear * 15) / (26 * 12)) : 0;

  const grossYear = Math.max(0, ctc - (input.employerPfInCtc ? employerPfYear : 0) - gratuityYear);
  const variablePay = Math.min(whole(input.variablePay), grossYear);
  const professionalTaxYear = Math.min(whole(input.professionalTaxMonth) * 12, PROFESSIONAL_TAX_YEAR_CAP);

  const taxInput = (salary: number): TaxInput => ({
    salary,
    otherIncome: 0,
    age: "below60",
    deductions80C: employeePfYear + whole(input.other80C),
    deductions80D: 0,
    hraExempt: whole(input.hraExempt),
    homeLoanInterest: 0,
    npsExtra: 0,
    otherDeductions: whole(input.otherDeductions) + professionalTaxYear,
  });
  const tax = (salary: number, regime: Regime) =>
    (regime === "new" ? newRegime(taxInput(salary)) : oldRegime(taxInput(salary))).totalTax;

  const taxYear = tax(grossYear, input.regime);
  const taxOnFixed = tax(grossYear - variablePay, input.regime);
  const taxOnVariable = Math.max(0, taxYear - taxOnFixed);

  const inHandYear = grossYear - employeePfYear - professionalTaxYear - taxYear;
  const variableInHand = variablePay - taxOnVariable;
  const inHandMonth = (inHandYear - variableInHand) / 12;

  return {
    basicYear,
    basicMonth: basicYear / 12,
    employeePfMonth,
    employeePfYear,
    employerPfYear,
    gratuityYear,
    grossYear,
    variablePay,
    professionalTaxYear,
    taxYear,
    taxOnVariable,
    newRegimeTax: tax(grossYear, "new"),
    oldRegimeTax: tax(grossYear, "old"),
    inHandMonth,
    variableInHand,
    inHandYear,
    basicExceedsFixed: basicYear > grossYear - variablePay,
  };
}
