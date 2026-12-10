"use client";

import * as React from "react";

import { CalculatorShell, InvalidNotice } from "@/components/tools/calculator-shell";
import { LineChart } from "@/components/tools/line-chart";
import { NumberField } from "@/components/tools/number-field";
import { ResultStat } from "@/components/tools/result-stat";
import { formatLimitRupees } from "@/lib/calculators/format";
import { lumpsumPath, lumpsumValuePaise } from "@/lib/calculators/growth";
import { toBasisPoints } from "@/lib/calculators/inflation";

export function LumpsumCalculator() {
  const [amount, setAmount] = React.useState(100000);
  const [rate, setRate] = React.useState(12);
  const [years, setYears] = React.useState(10);
  const [valid, setValid] = React.useState({ amount: true, rate: true, years: true });
  const setValidKey = (key: keyof typeof valid, ok: boolean) => setValid((s) => ({ ...s, [key]: ok }));

  const rateBp = toBasisPoints(rate);
  const ok = Object.values(valid).every(Boolean) && rateBp !== null && Number.isInteger(years);
  const result = React.useMemo(() => {
    if (!ok || rateBp === null) return null;
    const p = Math.round(amount * 100);
    const value = lumpsumValuePaise(p, rateBp, years);
    return { p, value, path: lumpsumPath(p, rateBp, years).map((v) => v / 100) };
  }, [ok, amount, rateBp, years]);

  return (
    <CalculatorShell
      inputs={
        <>
          <NumberField id="ls-amount" label="One-time investment" prefix="₹" value={amount} min={500} max={100000000} scale="log" formatLimit={formatLimitRupees} onChange={(v, k) => { setAmount(v); setValidKey("amount", k); }} />
          <NumberField id="ls-rate" label="Expected return (per year)" suffix="%" value={rate} min={1} max={30} step={0.05} formatLimit={(v) => `${v}%`} hint="Your assumption, not a promise. Try a few rates to see the range." onChange={(v, k) => { setRate(v); setValidKey("rate", k); }} />
          <NumberField id="ls-years" label="Years" value={years} min={1} max={40} formatLimit={(v) => String(v)} onChange={(v, k) => { setYears(Math.round(v)); setValidKey("years", k && Number.isInteger(v)); }} />
        </>
      }
      results={
        result ? (
          <div className="space-y-7">
            <dl className="space-y-5">
              <ResultStat label={`Value after ${years} year${years === 1 ? "" : "s"}`} value={result.value / 100} emphasis />
              <div className="grid gap-5 sm:grid-cols-2">
                <ResultStat label="Amount invested" value={result.p / 100} />
                <ResultStat label="Gain" value={(result.value - result.p) / 100} />
              </div>
            </dl>
            <p className="text-[0.9375rem] leading-relaxed text-muted">
              At {rate}% a year, the money grows to {(result.value / result.p).toFixed(2)} times what you put in.
            </p>
            <LineChart
              caption="Value at the end of each year"
              series={[
                { label: "Value", color: "#22D3EE", values: result.path },
                { label: "Amount invested", color: "#6366F1", values: result.path.map(() => result.p / 100), dashed: true },
              ]}
            />
          </div>
        ) : (
          <InvalidNotice />
        )
      }
    />
  );
}
