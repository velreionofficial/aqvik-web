/**
 * One-time investment growth and CAGR. Amounts in paise, rates in basis
 * points (12.5% = 1250). No imports, so the tests can run this file directly
 * with Node.
 */

const BP = 10_000n;

/** a ÷ b rounded half up (a, b > 0). */
function divRound(a: bigint, b: bigint): bigint {
  return (2n * a + b) / (2n * b);
}

/** Value of a one-time investment after whole years: P × (1 + r)^n, exact, rounded to the paisa at the end. */
export function lumpsumValuePaise(amountPaise: number, rateBp: number, years: number): number {
  const n = BigInt(years);
  return Number(divRound(BigInt(amountPaise) * (BP + BigInt(rateBp)) ** n, BP ** n));
}

/** Value at the end of each year 1..n, for the chart. */
export function lumpsumPath(amountPaise: number, rateBp: number, years: number): number[] {
  return Array.from({ length: years }, (_, i) => lumpsumValuePaise(amountPaise, rateBp, i + 1));
}

/** Rounds half away from zero to a whole number of basis points. */
function toBp(fraction: number): number {
  return Math.sign(fraction) * Math.round(Math.abs(fraction) * 10_000 + 1e-9);
}

/**
 * Compound annual growth rate in basis points: (end ÷ start)^(12 ÷ months) − 1.
 * Needs a positive start, a non-negative end and at least 12 months; otherwise null.
 */
export function cagrBp(startPaise: number, endPaise: number, months: number): number | null {
  if (!(startPaise > 0) || !(endPaise >= 0) || !Number.isInteger(months) || months < 12) return null;
  return toBp(Math.pow(endPaise / startPaise, 12 / months) - 1);
}

/** Absolute return in basis points: (end − start) ÷ start. Ignores time. */
export function absoluteReturnBp(startPaise: number, endPaise: number): number | null {
  if (!(startPaise > 0) || !(endPaise >= 0)) return null;
  return toBp((endPaise - startPaise) / startPaise);
}
