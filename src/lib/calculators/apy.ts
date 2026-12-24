/**
 * Atal Pension Yojana (APY): the monthly contribution from the scheme's
 * published chart, by the age of joining and the pension chosen. Amounts in
 * whole rupees. No imports, so the tests can run this file directly with Node.
 *
 * Checked on 24 Dec 2026:
 * - The monthly figures below are the scheme's chart ("Monthly … prescribed
 *   contributions under APY"), read from two published copies that agree in
 *   every cell, and matched with government sources at ages 18, 20, 25, 30,
 *   35 and 40.
 * - Joining age 18 to 40; contributions are paid until 60; pension of ₹1,000
 *   to ₹5,000 a month from 60, guaranteed by the Central Government.
 * - The chart's "return of corpus to the nominee" is ₹1.7 lakh for each
 *   ₹1,000 of pension.
 * - The scheme also has quarterly and half-yearly charts. They are left out
 *   because the published copies do not agree on those figures.
 */

export const APY_MIN_AGE = 18;
export const APY_MAX_AGE = 40;
export const APY_PENSION_AGE = 60;
export const APY_PENSIONS = [1000, 2000, 3000, 4000, 5000] as const;
export type ApyPension = (typeof APY_PENSIONS)[number];

/** Corpus returned to the nominee for each ₹1,000 of pension, as shown in the chart. */
export const APY_CORPUS_PER_1000 = 1_70_000;

/** Monthly contribution for a pension of ₹1,000, ₹2,000, ₹3,000, ₹4,000 and ₹5,000; first row is age 18. */
const MONTHLY: readonly (readonly [number, number, number, number, number])[] = [
  [42, 84, 126, 168, 210], // 18
  [46, 92, 138, 183, 228], // 19
  [50, 100, 150, 198, 248], // 20
  [54, 108, 162, 215, 269], // 21
  [59, 117, 177, 234, 292], // 22
  [64, 127, 192, 254, 318], // 23
  [70, 139, 208, 277, 346], // 24
  [76, 151, 226, 301, 376], // 25
  [82, 164, 246, 327, 409], // 26
  [90, 178, 268, 356, 446], // 27
  [97, 194, 292, 388, 485], // 28
  [106, 212, 318, 423, 529], // 29
  [116, 231, 347, 462, 577], // 30
  [126, 252, 379, 504, 630], // 31
  [138, 276, 414, 551, 689], // 32
  [151, 302, 453, 602, 752], // 33
  [165, 330, 495, 659, 824], // 34
  [181, 362, 543, 722, 902], // 35
  [198, 396, 594, 792, 990], // 36
  [218, 436, 654, 870, 1087], // 37
  [240, 480, 720, 957, 1196], // 38
  [264, 528, 792, 1054, 1318], // 39
  [291, 582, 873, 1164, 1454], // 40
];

/** The monthly contribution, or null when the age or the pension is not in the chart. */
export function apyMonthly(age: number, pension: number): number | null {
  const column = APY_PENSIONS.indexOf(pension as ApyPension);
  const row = MONTHLY[age - APY_MIN_AGE];
  if (!Number.isInteger(age) || column < 0 || !row) return null;
  return row[column]!;
}

export type ApyPlan = {
  age: number;
  pension: ApyPension;
  monthly: number;
  /** Years of contributions, from joining to 60. */
  years: number;
  /** monthly × 12 × years, with no late-payment interest. */
  totalPaid: number;
  /** The chart's indicative corpus returned to the nominee. */
  corpusToNominee: number;
  /** The monthly contribution if joining one year later; null at 40. */
  monthlyNextYear: number | null;
};

export function apyPlan(age: number, pension: ApyPension): ApyPlan | null {
  const monthly = apyMonthly(age, pension);
  if (monthly === null) return null;
  const years = APY_PENSION_AGE - age;
  return {
    age,
    pension,
    monthly,
    years,
    totalPaid: monthly * 12 * years,
    corpusToNominee: (APY_CORPUS_PER_1000 * pension) / 1000,
    monthlyNextYear: apyMonthly(age + 1, pension),
  };
}

/** Every age in the chart for one pension. */
export function apyChart(pension: ApyPension): { age: number; years: number; monthly: number }[] {
  return MONTHLY.map((_, index) => {
    const age = APY_MIN_AGE + index;
    return { age, years: APY_PENSION_AGE - age, monthly: apyMonthly(age, pension)! };
  });
}
