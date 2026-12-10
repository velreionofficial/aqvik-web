/**
 * Gratuity for a monthly-paid employee under the Code on Social Security,
 * 2020 (in force from 21 November 2025; same formula as the Payment of
 * Gratuity Act, 1972). Amounts in paise. No imports, so the tests can run
 * this file directly with Node.
 *
 * Checked on 10 Dec 2026: 15 days' wages per year with a month taken as 26
 * days; a part-year over six months counts as a year; ceiling ₹20 lakh;
 * fixed-term employees are paid pro rata after one year.
 */

/** The most the law requires an employer to pay: ₹20 lakh. */
export const GRATUITY_CEILING_PAISE = 20_00_000_00;

export type GratuityKind = "regular" | "fixed-term";

export type GratuityInput = {
  /** Last drawn monthly wages (basic pay + dearness allowance). */
  wagesPaise: number;
  years: number;
  /** Extra whole months beyond the completed years, 0 to 11. */
  months: number;
  kind: GratuityKind;
};

export type GratuityResult = {
  /** Regular: the whole years used in the formula. Fixed-term: total months worked. */
  counted: number;
  /** wages × 15 ÷ 26 × years, before the ceiling. */
  formulaPaise: number;
  /** After the ₹20 lakh ceiling. */
  payablePaise: number;
  capped: boolean;
  /** Five years of service for a regular employee, one year for a fixed-term employee. */
  meetsService: boolean;
};

/** a ÷ b rounded half up (a ≥ 0, b > 0). */
function divRound(a: bigint, b: bigint): bigint {
  return (2n * a + b) / (2n * b);
}

export function gratuity({ wagesPaise, years, months, kind }: GratuityInput): GratuityResult {
  const totalMonths = years * 12 + months;
  const wages = BigInt(wagesPaise);
  let counted: number;
  let formula: bigint;
  if (kind === "regular") {
    // "Part thereof in excess of six months" counts as one more year.
    counted = years + (months > 6 ? 1 : 0);
    formula = divRound(wages * 15n * BigInt(counted), 26n);
  } else {
    counted = totalMonths;
    formula = divRound(wages * 15n * BigInt(totalMonths), 26n * 12n);
  }
  const formulaPaise = Number(formula);
  const payablePaise = Math.min(formulaPaise, GRATUITY_CEILING_PAISE);
  return {
    counted,
    formulaPaise,
    payablePaise,
    capped: formulaPaise > GRATUITY_CEILING_PAISE,
    meetsService: kind === "regular" ? years >= 5 : totalMonths >= 12,
  };
}
