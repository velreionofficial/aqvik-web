"use client";

import * as React from "react";

import { CalculatorShell, InvalidNotice } from "@/components/tools/calculator-shell";
import { NumberField } from "@/components/tools/number-field";
import { ResultStat } from "@/components/tools/result-stat";
import { formatLimitRupees, formatRupees } from "@/lib/calculators/format";
import { absoluteReturnBp, cagrBp } from "@/lib/calculators/growth";

const pct = (bp: number) => `${bp < 0 ? "−" : ""}${(Math.abs(bp) / 100).toFixed(2)}%`;

export function CagrCalculator() {
  const [start, setStart] = React.useState(100000);
  const [end, setEnd] = React.useState(200000);
  const [years, setYears] = React.useState(5);
  const [months, setMonths] = React.useState(0);
  const [valid, setValid] = React.useState({ start: true, end: true, years: true, months: true });
  const setValidKey = (key: keyof typeof valid, ok: boolean) => setValid((s) => ({ ...s, [key]: ok }));

  const total = years * 12 + months;
  const ok = Object.values(valid).every(Boolean);
  const result = React.useMemo(() => {
    if (!ok) return null;
    const s = Math.round(start * 100);
    const e = Math.round(end * 100);
    const cagr = cagrBp(s, e, total);
    const absolute = absoluteReturnBp(s, e);
    return cagr === null || absolute === null ? null : { cagr, absolute, change: (e - s) / 100 };
  }, [ok, start, end, total]);

  const period = `${years} year${years === 1 ? "" : "s"}${months ? ` ${months} month${months === 1 ? "" : "s"}` : ""}`;

  return (
    <CalculatorShell
      inputs={
        <>
          <NumberField id="cagr-start" label="Starting value" prefix="₹" value={start} min={100} max={1000000000} scale="log" formatLimit={formatLimitRupees} onChange={(v, k) => { setStart(v); setValidKey("start", k); }} />
          <NumberField id="cagr-end" label="Ending value" prefix="₹" value={end} min={100} max={1000000000} scale="log" formatLimit={formatLimitRupees} onChange={(v, k) => { setEnd(v); setValidKey("end", k); }} />
          <div className="grid gap-6 sm:grid-cols-2">
            <NumberField id="cagr-years" label="Years" value={years} min={1} max={50} formatLimit={(v) => String(v)} onChange={(v, k) => { setYears(Math.round(v)); setValidKey("years", k && Number.isInteger(v)); }} />
            <NumberField id="cagr-months" label="Months" value={months} min={0} max={11} formatLimit={(v) => String(v)} onChange={(v, k) => { setMonths(Math.round(v)); setValidKey("months", k && Number.isInteger(v)); }} />
          </div>
        </>
      }
      results={
        result ? (
          <div className="space-y-6">
            <dl className="space-y-5">
              <div>
                <dt className="text-sm text-muted">CAGR (per year)</dt>
                <dd className="mt-1.5 text-[1.75rem] font-semibold tabular-nums tracking-tight text-foreground sm:text-[2rem]">{pct(result.cagr)}</dd>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-muted">Absolute return</dt>
                  <dd className="mt-1.5 text-xl font-medium tabular-nums tracking-tight text-foreground">{pct(result.absolute)}</dd>
                </div>
                <ResultStat label={result.change < 0 ? "Loss" : "Gain"} value={Math.abs(result.change)} />
              </div>
            </dl>
            <p className="text-[0.9375rem] leading-relaxed text-muted">
              {result.cagr === 0
                ? `The value did not change over ${period}.`
                : `${formatRupees(start, false)} ${result.cagr > 0 ? "growing" : "falling"} at ${pct(Math.abs(result.cagr))} every year becomes ${formatRupees(end, false)} in ${period}.`}
            </p>
            <p className="text-sm leading-relaxed text-muted-dim">
              CAGR is a smoothed rate. The real value can rise and fall along the way.
            </p>
          </div>
        ) : (
          <InvalidNotice />
        )
      }
    />
  );
}
