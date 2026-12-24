/**
 * Profit, margin and markup on a sale. Amounts in paise, percentages in
 * basis points (25% = 2500). Exact integer maths. No imports, so the tests
 * can run this file directly with Node.
 *
 * profit = selling price − cost
 * margin = profit ÷ selling price (what share of the price is profit)
 * markup = profit ÷ cost (how much is added on top of the cost)
 */

export type MarginResult = {
  costPaise: number;
  pricePaise: number;
  /** Negative when the item sells below cost. */
  profitPaise: number;
  /** Profit as a share of the selling price; null when the price is zero. */
  marginBp: number | null;
  /** Profit as a share of the cost; null when the cost is zero. */
  markupBp: number | null;
};

/** a ÷ b rounded half away from zero (b > 0). */
function divRound(a: bigint, b: bigint): bigint {
  return a < 0n ? -((2n * -a + b) / (2n * b)) : (2n * a + b) / (2n * b);
}

export function fromPrices(costPaise: number, pricePaise: number): MarginResult {
  const profit = BigInt(pricePaise) - BigInt(costPaise);
  return {
    costPaise,
    pricePaise,
    profitPaise: Number(profit),
    marginBp: pricePaise > 0 ? Number(divRound(profit * 10_000n, BigInt(pricePaise))) : null,
    markupBp: costPaise > 0 ? Number(divRound(profit * 10_000n, BigInt(costPaise))) : null,
  };
}

/** The price at which profit is `marginBp` of the price: cost ÷ (1 − margin). Null at 100% or more. */
export function priceForMargin(costPaise: number, marginBp: number): MarginResult | null {
  if (marginBp >= 10_000 || marginBp < 0) return null;
  const price = divRound(BigInt(costPaise) * 10_000n, BigInt(10_000 - marginBp));
  return fromPrices(costPaise, Number(price));
}

/** The price that adds `markupBp` on top of the cost: cost × (1 + markup). */
export function priceForMarkup(costPaise: number, markupBp: number): MarginResult | null {
  if (markupBp < 0) return null;
  const price = divRound(BigInt(costPaise) * BigInt(10_000 + markupBp), 10_000n);
  return fromPrices(costPaise, Number(price));
}

/** A price with GST added on top, rounded to the paisa. */
export function withGst(pricePaise: number, gstBp: number): number {
  return Number(divRound(BigInt(pricePaise) * BigInt(10_000 + gstBp), 10_000n));
}
