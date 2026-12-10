"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";

import { CalculatorShell } from "@/components/tools/calculator-shell";
import { ResultStat } from "@/components/tools/result-stat";
import { formatNumber } from "@/lib/calculators/format";
import { averageBuy, positionAt } from "@/lib/calculators/stock-average";
import { cn } from "@/lib/utils";

type Row = { id: number; qty: string; price: string };

const MAX_ROWS = 10;
const MAX_QTY = 100_000_000;
const MAX_PRICE = 1_000_000;

const inputClass =
  "w-full min-w-0 rounded-xl border bg-background/60 px-3 py-2.5 text-right text-[0.9375rem] tabular-nums text-foreground focus:outline-none focus:ring-2 focus:ring-primary";

const clean = (text: string) => text.replace(/,/g, "").trim();

/** Whole shares, 1 to 10 crore. Empty is allowed (the row is skipped); null means invalid. */
function parseQty(text: string): number | "empty" | null {
  const t = clean(text);
  if (t === "") return "empty";
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= MAX_QTY ? n : null;
}

/** A price in rupees with up to two decimals, as paise. */
function parsePrice(text: string): number | "empty" | null {
  const t = clean(text);
  if (t === "") return "empty";
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 && n <= MAX_PRICE ? Math.round(n * 100) : null;
}

const pct = (bp: number) => `${(Math.abs(bp) / 100).toFixed(2)}%`;

export function StockAverageCalculator() {
  const nextId = React.useRef(3);
  const [rows, setRows] = React.useState<Row[]>([
    { id: 1, qty: "10", price: "100" },
    { id: 2, qty: "10", price: "80" },
  ]);
  const [market, setMarket] = React.useState("");

  const update = (id: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const parsed = rows.map((row) => {
    const qty = parseQty(row.qty);
    const price = parsePrice(row.price);
    const blank = qty === "empty" && price === "empty";
    return {
      row,
      blank,
      qtyBad: !blank && (qty === null || qty === "empty"),
      priceBad: !blank && (price === null || price === "empty"),
      buy: typeof qty === "number" && typeof price === "number" ? { qty, pricePaise: price } : null,
    };
  });
  const hasError = parsed.some((p) => p.qtyBad || p.priceBad);
  const marketPaise = parsePrice(market);
  const marketBad = marketPaise === null;

  const average = hasError ? null : averageBuy(parsed.flatMap((p) => (p.buy ? [p.buy] : [])));
  const position = average && typeof marketPaise === "number" ? positionAt(average, marketPaise) : null;

  return (
    <CalculatorShell
      inputs={
        <>
          <fieldset>
            <legend className="text-[0.9375rem] font-medium text-foreground">Your purchases of the same share</legend>
            <div className="mt-4 grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1fr)_2.25rem] items-center gap-x-2 gap-y-2.5">
              <span />
              <span className="text-sm text-muted">Quantity</span>
              <span className="text-sm text-muted">Price (₹)</span>
              <span />
              {parsed.map((p, index) => (
                <React.Fragment key={p.row.id}>
                  <span aria-hidden="true" className="font-mono text-xs text-muted-dim">{index + 1}</span>
                  <input
                    aria-label={`Purchase ${index + 1} quantity`}
                    inputMode="numeric"
                    autoComplete="off"
                    value={p.row.qty}
                    onChange={(e) => update(p.row.id, { qty: e.target.value })}
                    aria-invalid={p.qtyBad || undefined}
                    className={cn(inputClass, p.qtyBad ? "border-warning/60" : "border-white/10")}
                  />
                  <input
                    aria-label={`Purchase ${index + 1} price per share`}
                    inputMode="decimal"
                    autoComplete="off"
                    value={p.row.price}
                    onChange={(e) => update(p.row.id, { price: e.target.value })}
                    aria-invalid={p.priceBad || undefined}
                    className={cn(inputClass, p.priceBad ? "border-warning/60" : "border-white/10")}
                  />
                  {rows.length > 1 ? (
                    <button
                      type="button"
                      aria-label={`Remove purchase ${index + 1}`}
                      onClick={() => setRows((rs) => rs.filter((r) => r.id !== p.row.id))}
                      className="inline-flex size-9 items-center justify-center rounded-full text-muted-dim hover:bg-white/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <X aria-hidden="true" className="size-4" />
                    </button>
                  ) : (
                    <span />
                  )}
                </React.Fragment>
              ))}
            </div>
            {hasError ? (
              <p className="mt-3 text-sm text-warning">
                Enter a whole number of shares and a price above zero (up to two decimals) in each row you use, or leave the row empty.
              </p>
            ) : null}
            {rows.length < MAX_ROWS ? (
              <button
                type="button"
                onClick={() => setRows((rs) => [...rs, { id: nextId.current++, qty: "", price: "" }])}
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Plus aria-hidden="true" className="size-4" />
                Add a purchase
              </button>
            ) : null}
          </fieldset>

          <div>
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="sa-market" className="text-[0.9375rem] font-medium text-foreground">
                Current price per share <span className="font-normal text-muted">(optional)</span>
              </label>
              <div className={cn("flex w-40 shrink-0 items-center rounded-xl border bg-background/60 px-3 focus-within:ring-2 focus-within:ring-primary", marketBad ? "border-warning/60" : "border-white/10")}>
                <span className="text-sm text-muted-dim">₹</span>
                <input
                  id="sa-market"
                  inputMode="decimal"
                  autoComplete="off"
                  value={market}
                  onChange={(e) => setMarket(e.target.value)}
                  aria-invalid={marketBad || undefined}
                  className="w-full min-w-0 bg-transparent py-2.5 text-right text-[0.9375rem] tabular-nums text-foreground focus:outline-none"
                />
              </div>
            </div>
            <p className={cn("mt-2 text-sm leading-relaxed", marketBad ? "text-warning" : "text-muted")}>
              {marketBad ? "Enter a price above zero, with up to two decimals." : "Fill this to see what the holding is worth now and the gain or loss."}
            </p>
          </div>
        </>
      }
      results={
        average ? (
          <div className="space-y-6">
            <dl className="space-y-5">
              <ResultStat label="Average price per share" value={average.avgPaise / 100} emphasis />
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-muted">Total shares</dt>
                  <dd className="mt-1.5 text-xl font-medium tabular-nums tracking-tight text-foreground">{formatNumber(average.qty)}</dd>
                </div>
                <ResultStat label="Total cost" value={average.costPaise / 100} />
              </div>
              {position ? (
                <div className="grid gap-5 border-t border-hairline/60 pt-5 sm:grid-cols-2">
                  <ResultStat label="Value at the current price" value={position.valuePaise / 100} />
                  <ResultStat label={position.gainPaise < 0 ? "Loss" : "Gain"} value={Math.abs(position.gainPaise) / 100} />
                </div>
              ) : null}
            </dl>
            {position && position.gainBp !== null ? (
              <p className="text-[0.9375rem] leading-relaxed text-muted">
                {position.gainPaise === 0
                  ? "At this price the holding is worth exactly what you paid."
                  : `At this price the holding is ${pct(position.gainBp)} ${position.gainPaise > 0 ? "above" : "below"} what you paid.`}
              </p>
            ) : null}
            <p className="text-sm leading-relaxed text-muted-dim">Before brokerage, taxes and other charges.</p>
          </div>
        ) : (
          <p className="text-[0.9375rem] leading-relaxed text-muted">
            {hasError ? "Fix the highlighted box to see the result." : "Enter at least one purchase to see the average price."}
          </p>
        )
      }
    />
  );
}
