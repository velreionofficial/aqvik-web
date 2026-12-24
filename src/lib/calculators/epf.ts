/**
 * EPF (Employees' Provident Fund): how one month's contribution is split, and
 * a year-by-year estimate of the balance at retirement. Amounts in paise,
 * rates in basis points (8.25% = 825). Exact integer maths. No imports, so
 * the tests can run this file directly with Node.
 *
 * Checked on 24 Dec 2026:
 * - The employee pays 12% of basic pay plus DA. The employer pays 12% too:
 *   8.33% of wages up to the wage ceiling goes to the Employees' Pension
 *   Scheme (EPS) and the rest to the EPF account.
 * - The wage ceiling is ₹25,000 a month from 17 September 2026 (notification
 *   S.O. 5109(E) under the Code on Social Security, 2020; it was ₹15,000
 *   before). Above it, PF may be limited to 12% of the ceiling.
 * - Each share is a whole rupee, and the employer's EPF share is his 12% less
 *   the pension part: on ₹25,000 that is ₹3,000, ₹2,083 and ₹917 (EPFO's FAQ
 *   on the wage ceiling, September 2026).
 * - Interest is worked out each month on the balance at the start of the
 *   month, at a twelfth of the yearly rate, and credited once at the end of
 *   the financial year. A contribution earns from the month after it is
 *   credited, and the year's interest is rounded to the rupee. 8.25% was
 *   declared for 2025-26.
 */

/** The PF wage ceiling: ₹25,000 a month from 17 September 2026. */
export const PF_WAGE_CEILING_PAISE = 25_000_00;
/** The employee's share, and the employer's matching share: 12%. */
export const PF_SHARE_BP = 1200;
/** The part of the employer's share that goes to the pension scheme: 8.33% of wages up to the ceiling. */
export const EPS_BP = 833;
/** The interest rate declared for 2025-26. */
export const EPF_RATE_2025_26_BP = 825;

/** "full": 12% of the whole basic pay. "ceiling": 12% of basic pay up to the wage ceiling. */
export type PfBase = "full" | "ceiling";

export type PfSplit = {
  /** The wages PF is worked out on. */
  pfWagesPaise: number;
  /** The employee's 12%. */
  employeePaise: number;
  /** The part of the employer's 12% that goes to the pension scheme (EPS). */
  epsPaise: number;
  /** The rest of the employer's 12%, which goes to the EPF account. */
  employerEpfPaise: number;
};

/** a ÷ b rounded half up (a ≥ 0, b > 0). */
function divRound(a: bigint, b: bigint): bigint {
  return (2n * a + b) / (2n * b);
}

/** `bp` basis points of an amount, rounded half up to the rupee; in and out in paise. */
function shareToRupee(paise: number, bp: number): number {
  return Number(divRound(BigInt(paise) * BigInt(bp), 10_000n * 100n)) * 100;
}

/** One month's PF on monthly wages (basic pay + DA). */
export function pfSplit(wagesPaise: number, base: PfBase, epsMember: boolean): PfSplit {
  const upToCeiling = Math.min(wagesPaise, PF_WAGE_CEILING_PAISE);
  const pfWagesPaise = base === "ceiling" ? upToCeiling : wagesPaise;
  const employeePaise = shareToRupee(pfWagesPaise, PF_SHARE_BP);
  const epsPaise = epsMember ? Math.min(employeePaise, shareToRupee(upToCeiling, EPS_BP)) : 0;
  return { pfWagesPaise, employeePaise, epsPaise, employerEpfPaise: employeePaise - epsPaise };
}

export type EpfInput = {
  /** Monthly basic pay + DA today. */
  wagesPaise: number;
  /** Whole years of contributions from now to retirement. */
  years: number;
  /** EPF balance today. */
  openingPaise: number;
  /** Yearly raise in wages, and in the voluntary contribution. */
  raiseBp: number;
  /** Interest rate, used for every year. */
  rateBp: number;
  base: PfBase;
  epsMember: boolean;
  /** Voluntary contribution (VPF) a month today. The employer does not match it. */
  vpfPaise: number;
};

export type EpfRow = {
  year: number;
  /** Monthly wages in this year. */
  wagesPaise: number;
  /** The employee's share for the year, voluntary contribution included. */
  employeePaise: number;
  /** The employer's share that reached the EPF account in the year. */
  employerPaise: number;
  /** Paid into the pension scheme in the year; not part of the balance. */
  epsPaise: number;
  interestPaise: number;
  /** Balance at the end of the year. */
  balancePaise: number;
};

export type EpfResult = {
  rows: EpfRow[];
  /** This year's monthly split, before any raise. */
  monthly: PfSplit;
  openingPaise: number;
  employeePaise: number;
  employerPaise: number;
  epsPaise: number;
  interestPaise: number;
  balancePaise: number;
};

/** An amount raised by `bp` basis points, rounded to the rupee. */
function raised(paise: number, bp: number): number {
  return Number(divRound(BigInt(paise) * BigInt(10_000 + bp), 10_000n * 100n)) * 100;
}

/**
 * Twelve equal monthly credits in each year. Interest for the year =
 * (opening balance × 12 + monthly credit × 66) × rate ÷ 12, because the
 * credits earn 11, 10, … 0 months in the year they are made (66 in all).
 * The wage ceiling is kept at today's figure for every year.
 */
export function epfProjection(input: EpfInput): EpfResult {
  const { years, openingPaise, raiseBp, rateBp, base, epsMember } = input;
  const rows: EpfRow[] = [];
  let wages = input.wagesPaise;
  let vpf = input.vpfPaise;
  let balance = BigInt(openingPaise);
  let employeeTotal = 0;
  let employerTotal = 0;
  let epsTotal = 0;
  let interestTotal = 0;

  for (let year = 1; year <= years; year += 1) {
    const split = pfSplit(wages, base, epsMember);
    const own = split.employeePaise + vpf;
    const monthly = BigInt(own + split.employerEpfPaise);
    const interest = Number(divRound((balance * 12n + monthly * 66n) * BigInt(rateBp), 12n * 10_000n * 100n)) * 100;
    balance += monthly * 12n + BigInt(interest);
    employeeTotal += own * 12;
    employerTotal += split.employerEpfPaise * 12;
    epsTotal += split.epsPaise * 12;
    interestTotal += interest;
    rows.push({
      year,
      wagesPaise: wages,
      employeePaise: own * 12,
      employerPaise: split.employerEpfPaise * 12,
      epsPaise: split.epsPaise * 12,
      interestPaise: interest,
      balancePaise: Number(balance),
    });
    wages = raised(wages, raiseBp);
    vpf = raised(vpf, raiseBp);
  }

  return {
    rows,
    monthly: pfSplit(input.wagesPaise, base, epsMember),
    openingPaise,
    employeePaise: employeeTotal,
    employerPaise: employerTotal,
    epsPaise: epsTotal,
    interestPaise: interestTotal,
    balancePaise: Number(balance),
  };
}
