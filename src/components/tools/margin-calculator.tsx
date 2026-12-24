"use client";

import * as React from "react";

import { CalculatorShell, InvalidNotice } from "@/components/tools/calculator-shell";
import { Choice } from "@/components/tools/choice";
import { NumberField } from "@/components/tools/number-field";
import { ResultStat } from "@/components/tools/result-stat";
import { formatLimitRupees, formatRupees } from "@/lib/calculators/format";
import { fromPrices, priceForMargin, priceForMarkup, withGst } from "@/lib/calculators/margin";

const MODES = [
  { value: "prices", label: "I know both prices" },
  { value: "margin", label: "I want a margin" },
  { value: "markup", label: "I want a markup" },
] as const;
type Mode = (typeof MODES)[number]["value"];

const GST = [
  { value: "0", label: "No GST" },
  { value: "5", label: "5%" },
  { value: "18", label: "18%" },
  { value: "40", label: "40%" },
] as const;

type Field = "cost" | "price" | "margin" | "markup" | "qty";

const pct = (bp: number | null) => (bp === null ? "—" : `${bp < 0 ? "−" : ""}${(Math.abs(bp) / 100).toFixed(2)}%`);

function Percent({ label, bp }: { label: string; bp: number | null }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1.5 text-xl font-medium tabular-nums tracking-tight text-foreground">{pct(bp)}</dd>
    </div>
  );
}

export function MarginCalculator() {
  const [mode, setMode] = React.useState<Mode>("prices");
  const [gst, setGst] = React.useState<(typeof GST)[number]["value"]>("0");
  const [values, setValues] = React.useState<Record<Field, number>>({ cost: 80, price: 100, margin: 20, markup: 25, qty: 1 });
  const [valid, setValid] = React.useState<Record<Field, boolean>>({ cost: true, price: true, margin: true, markup: true, qty: true });
  const set = (key: Field, wholeNumber = false) => (v: number, ok: boolean) => {
    setValues((s) => ({ ...s, [key]: wholeNumber ? Math.round(v) : v }));
    setValid((s) => ({ ...s, [key]: ok && (!wholeNumber || Number.isInteger(v)) }));
  };

  // Only the boxes on screen can block the result.
  const used = mode === "prices" ? "price" : mode;
  const ok = valid.cost && valid.qty && valid[used];
  const result = React.useMemo(() => {
    if (!ok) return null;
    const cost = Math.round(values.cost * 100);
    if (mode === "prices") return fromPrices(cost, Math.round(values.price * 100));
    return mode === "margin" ? priceForMargin(cost, Math.round(values.margin * 100)) : priceForMarkup(cost, Math.round(values.markup * 100));
  }, [ok, mode, values]);

  const loss = result !== null && result.profitPaise < 0;

  return (
    <CalculatorShell
      inputs={
        <>
          <Choice name="mg-mode" legend="What do you want to find?" value={mode} options={MODES} onChange={setMode} />
          <NumberField id="mg-cost" label="Cost of one item" prefix="₹" value={values.cost} min={1} max={10000000} scale="log" formatLimit={formatLimitRupees} hint="Purchase price plus freight, packing and other costs of that item." onChange={set("cost")} />
          {mode === "prices" ? (
            <NumberField id="mg-price" label="Selling price of one item" prefix="₹" value={values.price} min={1} max={10000000} scale="log" formatLimit={formatLimitRupees} onChange={set("price")} />
          ) : mode === "margin" ? (
            <NumberField id="mg-margin" label="Margin you want" suffix="%" value={values.margin} min={0} max={95} step={0.5} formatLimit={(v) => `${v}%`} hint="Profit as a share of the selling price." onChange={set("margin")} />
          ) : (
            <NumberField id="mg-markup" label="Markup you want" suffix="%" value={values.markup} min={0} max={500} step={0.5} formatLimit={(v) => `${v}%`} hint="Profit as a share of the cost." onChange={set("markup")} />
          )}
          <NumberField id="mg-qty" label="Items sold (optional)" value={values.qty} min={1} max={1000000} scale="log" onChange={set("qty", true)} />
          <Choice name="mg-gst" legend="Add GST to the price?" value={gst} options={GST} onChange={setGst} />
        </>
      }
      results={
        result ? (
          <div className="space-y-6">
            <dl className="space-y-5">
              {mode === "prices" ? (
                <ResultStat label={loss ? "Loss on one item" : "Profit on one item"} value={Math.abs(result.profitPaise) / 100} emphasis />
              ) : (
                <ResultStat label="Sell one item for" value={result.pricePaise / 100} emphasis />
              )}
              <div className="grid gap-5 sm:grid-cols-2">
                <Percent label="Margin (on price)" bp={result.marginBp} />
                <Percent label="Markup (on cost)" bp={result.markupBp} />
                {mode !== "prices" ? <ResultStat label="Profit on one item" value={result.profitPaise / 100} /> : null}
                {values.qty > 1 ? (
                  <ResultStat label={`${loss ? "Loss" : "Profit"} on ${values.qty.toLocaleString("en-IN")} items`} value={(Math.abs(result.profitPaise) * values.qty) / 100} />
                ) : null}
                {gst !== "0" ? <ResultStat label={`Price with ${gst}% GST`} value={withGst(result.pricePaise, Number(gst) * 100) / 100} /> : null}
              </div>
            </dl>
            {loss ? (
              <p className="text-[0.9375rem] leading-relaxed text-warning">This price is below your cost. You need at least {formatRupees(result.costPaise / 100)} to avoid a loss.</p>
            ) : (
              <p className="text-[0.9375rem] leading-relaxed text-muted">
                You keep {formatRupees((result.marginBp ?? 0) / 100)} out of every ₹100 of sales. A discount of more than {pct(result.marginBp)} on this price would be a loss.
              </p>
            )}
            {gst !== "0" ? <p className="text-sm leading-relaxed text-muted-dim">Profit is worked out before GST. The GST you collect goes to the government.</p> : null}
          </div>
        ) : (
          <InvalidNotice />
        )
      }
    />
  );
}
