/**
 * NPS (National Pension System): the corpus at exit from monthly
 * contributions, and how it divides into a lump sum and an annuity. Amounts
 * in rupees at full precision, rounded only when displayed, like the SIP
 * calculator (finance.ts), so the two give the same value for the same
 * inputs. No imports, so the tests can run this file directly with Node.
 *
 * Growth: a contribution goes in at the start of each month and the balance
 * grows by a twelfth of the yearly return every month.
 *
 * Exit rules checked on 24 Dec 2026 (PFRDA (Exits and Withdrawals under the
 * NPS) (Amendment) Regulations, 2025; PFRDA press release of 19 Dec 2025):
 * - Normal exit, non-government subscribers: at least 20% of the corpus buys
 *   an annuity and up to 80% can be taken as a lump sum. Government
 *   subscribers: at least 40% and up to 60%.
 * - Corpus of ₹8 lakh or less: the whole amount can be taken out.
 * - Above ₹8 lakh and up to ₹12 lakh: another choice is up to ₹6 lakh as a
 *   lump sum, with the rest in instalments over at least six years or as an
 *   annuity.
 * - Income tax exempts a lump sum of up to 60% of the corpus (Schedule II of
 *   the Income-tax Act, 2025); the exemption was not raised with the 80%.
 */

export type NpsSector = "non-government" | "government";

export const NPS_RULES = {
  /** The least share of the corpus that must buy an annuity at normal exit. */
  minAnnuityPct: { "non-government": 20, government: 40 },
  /** Up to this corpus, all of it can be withdrawn. */
  fullWithdrawalUpTo: 8_00_000,
  /** Up to this corpus, the ₹6 lakh lump-sum choice is open. */
  middleSlabUpTo: 12_00_000,
  middleSlabLumpSum: 6_00_000,
  /** The share of the corpus that the tax exemption on a lump sum covers. */
  taxFreeLumpSumPct: 60,
} as const;

export type NpsInput = {
  /** Contribution a month, today. */
  monthly: number;
  /** Raise the monthly amount by this percentage every 12 months. */
  stepUpPct: number;
  /** NPS balance today. */
  opening: number;
  /** Whole years until exit. */
  years: number;
  /** Assumed yearly return. */
  returnPct: number;
  /** Share of the corpus used to buy an annuity. */
  annuitySharePct: number;
  /** Assumed yearly annuity rate. */
  annuityRatePct: number;
};

export type NpsYearRow = { year: number; invested: number; value: number };

export type NpsResult = {
  corpus: number;
  /** The opening balance plus every contribution. */
  invested: number;
  growth: number;
  annuityPurchase: number;
  lumpSum: number;
  /** Annuity purchase × annuity rate ÷ 12, before tax. */
  monthlyPension: number;
  /** The part of the lump sum above 60% of the corpus, which the tax exemption does not cover. */
  lumpSumAboveExempt: number;
  yearly: NpsYearRow[];
};

export function npsProjection(input: NpsInput): NpsResult {
  const i = input.returnPct / 12 / 100;
  const months = input.years * 12;
  const yearly: NpsYearRow[] = [];

  let amount = input.monthly;
  let invested = input.opening;
  let value = input.opening;

  for (let month = 1; month <= months; month += 1) {
    if (month > 1 && (month - 1) % 12 === 0) amount *= 1 + input.stepUpPct / 100;
    invested += amount;
    value = (value + amount) * (1 + i);
    if (month % 12 === 0) yearly.push({ year: month / 12, invested, value });
  }

  const corpus = value;
  const annuityPurchase = (corpus * input.annuitySharePct) / 100;
  // Never below zero: at a 100% annuity share the subtraction can leave floating-point dust.
  const lumpSum = Math.max(0, corpus - annuityPurchase);
  // Less than half a paisa is floating-point dust, not a real excess.
  const aboveExempt = lumpSum - (corpus * NPS_RULES.taxFreeLumpSumPct) / 100;
  return {
    corpus,
    invested,
    growth: corpus - invested,
    annuityPurchase,
    lumpSum,
    monthlyPension: (annuityPurchase * input.annuityRatePct) / 100 / 12,
    lumpSumAboveExempt: aboveExempt > 0.005 ? aboveExempt : 0,
    yearly,
  };
}

/** Which of the three exit slabs a corpus falls in. */
export function npsSlab(corpus: number): "small" | "middle" | "large" {
  if (corpus <= NPS_RULES.fullWithdrawalUpTo) return "small";
  return corpus <= NPS_RULES.middleSlabUpTo ? "middle" : "large";
}
