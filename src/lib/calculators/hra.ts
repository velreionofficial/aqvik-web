/**
 * Tax-free part of house rent allowance for tax year 2026-27 (old regime
 * only), under Rule 279 of the Income-tax Rules, 2026. Amounts in paise. No
 * imports, so the tests can run this file directly with Node.
 *
 * Checked on 10 Dec 2026: the exempt amount is the least of (a) HRA received,
 * (b) rent paid minus 10% of salary, (c) 50% of salary in eight cities or 40%
 * elsewhere. Salary = basic pay + dearness allowance where the terms of
 * employment provide for it + commission as a fixed % of turnover.
 */

/** Cities with the 50% limit from 1 April 2026. */
export const HRA_FIFTY_PERCENT_CITIES = [
  "Mumbai",
  "Kolkata",
  "Delhi",
  "Chennai",
  "Hyderabad",
  "Pune",
  "Ahmedabad",
  "Bengaluru",
] as const;

export type HraInput = {
  /** Monthly salary for HRA: basic + DA (+ turnover commission). */
  salaryPaise: number;
  /** Monthly HRA received. */
  hraPaise: number;
  /** Monthly rent actually paid. */
  rentPaise: number;
  /** True for one of the eight 50% cities. */
  fiftyPercentCity: boolean;
  /** Months these figures applied for; 12 for a full year. */
  months?: number;
};

export type HraLimit = "received" | "rent" | "salary";

export type HraResult = {
  /** (a) HRA received in the period. */
  receivedPaise: number;
  /** (b) Rent paid minus 10% of salary, never below zero. */
  rentOverTenPaise: number;
  /** (c) 50% or 40% of salary. */
  salarySharePaise: number;
  exemptPaise: number;
  taxablePaise: number;
  /** The limit that decided the exemption (the first one on a tie). */
  limit: HraLimit;
};

export function hraExemption({ salaryPaise, hraPaise, rentPaise, fiftyPercentCity, months = 12 }: HraInput): HraResult {
  const salary = salaryPaise * months;
  const receivedPaise = hraPaise * months;
  const rentOverTenPaise = Math.max(0, rentPaise * months - Math.round(salary / 10));
  const salarySharePaise = Math.round((salary * (fiftyPercentCity ? 50 : 40)) / 100);
  const exemptPaise = Math.min(receivedPaise, rentOverTenPaise, salarySharePaise);
  const limit: HraLimit =
    exemptPaise === receivedPaise ? "received" : exemptPaise === rentOverTenPaise ? "rent" : "salary";
  return {
    receivedPaise,
    rentOverTenPaise,
    salarySharePaise,
    exemptPaise,
    taxablePaise: receivedPaise - exemptPaise,
    limit,
  };
}
