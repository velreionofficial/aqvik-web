/**
 * Average buy price across several purchases of the same share. Quantities
 * are whole shares, prices in paise. No imports, so the tests can run this
 * file directly with Node.
 */

export type Buy = { qty: number; pricePaise: number };

export type AverageResult = {
  qty: number;
  costPaise: number;
  /** Total cost ÷ total quantity, rounded half up to the paisa. */
  avgPaise: number;
};

/** Purchases with no quantity are ignored. Null when nothing was bought. */
export function averageBuy(buys: readonly Buy[]): AverageResult | null {
  let qty = 0n;
  let cost = 0n;
  for (const b of buys) {
    if (!(b.qty > 0) || !(b.pricePaise >= 0)) continue;
    qty += BigInt(b.qty);
    cost += BigInt(b.qty) * BigInt(b.pricePaise);
  }
  if (qty === 0n) return null;
  return { qty: Number(qty), costPaise: Number(cost), avgPaise: Number((2n * cost + qty) / (2n * qty)) };
}

export type PositionResult = {
  valuePaise: number;
  /** Value now − total cost; negative for a loss. */
  gainPaise: number;
  /** Gain as a share of cost, in basis points, rounded half away from zero. Null when the cost is zero. */
  gainBp: number | null;
};

/** What the holding is worth at a current price, before brokerage and taxes. */
export function positionAt(average: AverageResult, marketPricePaise: number): PositionResult {
  const valuePaise = average.qty * marketPricePaise;
  const gainPaise = valuePaise - average.costPaise;
  const gainBp =
    average.costPaise > 0
      ? Math.sign(gainPaise) * Math.round((Math.abs(gainPaise) / average.costPaise) * 10_000 + 1e-9)
      : null;
  return { valuePaise, gainPaise, gainBp };
}
