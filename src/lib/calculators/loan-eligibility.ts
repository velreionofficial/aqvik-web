/**
 * How much loan a monthly income can support. Amounts in paise, the rate and
 * the share of income in basis points. No imports, so the tests can run this
 * file directly with Node.
 */

export type EligibilityInput = {
  /** Monthly take-home income. */
  incomePaise: number;
  /** EMIs already being paid each month. */
  existingEmiPaise: number;
  /** Share of income allowed for all EMIs together (40% = 4000). */
  shareBp: number;
  /** Yearly interest rate (8.5% = 850). */
  rateBp: number;
  months: number;
};

export type EligibilityResult = {
  /** Income × share: the most all EMIs together may be. */
  emiLimitPaise: number;
  /** What is left for the new loan after existing EMIs (never below zero). */
  availableEmiPaise: number;
  /** The loan that EMI repays over the tenure, rounded down to the paisa. */
  loanPaise: number;
  totalPayablePaise: number;
  totalInterestPaise: number;
};

/**
 * Loan = EMI × ((1 + r)^n − 1) ÷ (r × (1 + r)^n), the EMI formula turned
 * around, with r the monthly rate. At 0% the loan is simply EMI × n.
 */
export function loanEligibility({ incomePaise, existingEmiPaise, shareBp, rateBp, months }: EligibilityInput): EligibilityResult {
  const emiLimitPaise = Math.round((incomePaise * shareBp) / 10_000);
  const availableEmiPaise = Math.max(0, emiLimitPaise - existingEmiPaise);
  const r = rateBp / 10_000 / 12;
  const factor = r === 0 ? months : (1 - Math.pow(1 + r, -months)) / r;
  const loanPaise = Math.floor(availableEmiPaise * factor + 1e-6);
  const totalPayablePaise = availableEmiPaise * months;
  return {
    emiLimitPaise,
    availableEmiPaise,
    loanPaise,
    totalPayablePaise,
    totalInterestPaise: Math.max(0, totalPayablePaise - loanPaise),
  };
}
