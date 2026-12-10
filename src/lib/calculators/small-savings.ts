/**
 * Year-by-year schedule for PPF and Sukanya Samriddhi accounts. Amounts in
 * paise, the rate in basis points (7.1% = 710). Exact integer maths; each
 * year's interest is rounded to the paisa. No imports, so the tests can run
 * this file directly with Node.
 *
 * Both schemes work out interest every month on the lowest balance between
 * the end of the 5th day and the end of the month, at one twelfth of the
 * yearly rate, and add it to the account once, at the end of the financial
 * year. So within a year interest is simple, and it compounds yearly.
 */

export type DepositTiming = "yearly" | "monthly";

export type SchemeInput = {
  /** Total deposited in one financial year. */
  yearlyDepositPaise: number;
  rateBp: number;
  /** Years in which deposits are made (PPF: all of them; SSY: the first 15). */
  depositYears: number;
  /** Years until maturity (PPF: same as depositYears; SSY: 21). */
  totalYears: number;
  /**
   * "yearly": the whole deposit goes in at the start of the year (by 5 April) and earns 12 months.
   * "monthly": one twelfth goes in by the 5th of each month; the k-th instalment earns 13 − k months.
   */
  timing: DepositTiming;
};

export type SchemeRow = { year: number; depositPaise: number; interestPaise: number; balancePaise: number };

export type SchemeResult = {
  rows: SchemeRow[];
  depositedPaise: number;
  interestPaise: number;
  maturityPaise: number;
};

/** a ÷ b rounded half up (a ≥ 0, b > 0). */
function divRound(a: bigint, b: bigint): bigint {
  return (2n * a + b) / (2n * b);
}

export function schemeSchedule({ yearlyDepositPaise, rateBp, depositYears, totalYears, timing }: SchemeInput): SchemeResult {
  const rate = BigInt(rateBp);
  // Months of interest the year's deposit earns, × 2 to stay in whole numbers:
  // yearly = 12 months; monthly = (12 + 11 + … + 1) ÷ 12 = 6.5 months.
  const depositMonthsX2 = timing === "yearly" ? 24n : 13n;
  const rows: SchemeRow[] = [];
  let balance = 0n;
  let deposited = 0n;
  let interestTotal = 0n;

  for (let year = 1; year <= totalYears; year += 1) {
    const deposit = year <= depositYears ? BigInt(yearlyDepositPaise) : 0n;
    // interest = (opening × 12 + deposit × months) × rate ÷ (12 × 10,000), with everything × 2
    const interest = divRound((balance * 24n + deposit * depositMonthsX2) * rate, 24n * 10_000n);
    balance += deposit + interest;
    deposited += deposit;
    interestTotal += interest;
    rows.push({ year, depositPaise: Number(deposit), interestPaise: Number(interest), balancePaise: Number(balance) });
  }

  return {
    rows,
    depositedPaise: Number(deposited),
    interestPaise: Number(interestTotal),
    maturityPaise: Number(balance),
  };
}

/** PPF limits for one financial year. */
export const PPF_MIN_RUPEES = 500;
export const PPF_MAX_RUPEES = 150_000;
/** Sukanya Samriddhi limits for one financial year, deposit years and maturity. */
export const SSY_MIN_RUPEES = 250;
export const SSY_MAX_RUPEES = 150_000;
export const SSY_DEPOSIT_YEARS = 15;
export const SSY_MATURITY_YEARS = 21;
