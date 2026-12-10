"use client";

import * as React from "react";

import { CalculatorShell, InvalidNotice } from "@/components/tools/calculator-shell";
import { Choice } from "@/components/tools/choice";
import { NumberField } from "@/components/tools/number-field";
import { ResultStat } from "@/components/tools/result-stat";
import { formatLimitRupees, formatRupees } from "@/lib/calculators/format";
import { gratuity, type GratuityKind } from "@/lib/calculators/gratuity";

const KINDS = [
  { value: "regular", label: "Regular employee" },
  { value: "fixed-term", label: "Fixed-term employee" },
] as const satisfies readonly { value: GratuityKind; label: string }[];

/** "7 years 7 months", "8 months", "10 years". */
const span = (years: number, months: number) =>
  [years || !months ? `${years} year${years === 1 ? "" : "s"}` : "", months ? `${months} month${months === 1 ? "" : "s"}` : ""]
    .filter(Boolean)
    .join(" ");

export function GratuityCalculator() {
  const [kind, setKind] = React.useState<GratuityKind>("regular");
  const [wages, setWages] = React.useState(50000);
  const [years, setYears] = React.useState(10);
  const [months, setMonths] = React.useState(0);
  const [valid, setValid] = React.useState({ wages: true, years: true, months: true });
  const setValidKey = (key: keyof typeof valid, ok: boolean) => setValid((s) => ({ ...s, [key]: ok }));

  const ok = Object.values(valid).every(Boolean);
  const result = React.useMemo(
    () => (ok ? gratuity({ wagesPaise: Math.round(wages * 100), years, months, kind }) : null),
    [ok, wages, years, months, kind],
  );

  return (
    <CalculatorShell
      inputs={
        <>
          <div>
            <Choice name="gratuity-kind" legend="How are you employed?" value={kind} options={KINDS} onChange={setKind} />
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {kind === "regular"
                ? "Gratuity is normally due after five years of continuous service."
                : "On a contract for a fixed period. Gratuity is due after one year, in proportion to the time worked."}
            </p>
          </div>
          <NumberField id="gr-wages" label="Last drawn monthly wages" prefix="₹" value={wages} min={1000} max={10000000} scale="log" formatLimit={formatLimitRupees} hint="Basic pay plus dearness allowance. Leave out HRA, bonus and other allowances." onChange={(v, k) => { setWages(v); setValidKey("wages", k); }} />
          <div className="grid gap-6 sm:grid-cols-2">
            <NumberField id="gr-years" label="Years of service" value={years} min={0} max={50} formatLimit={(v) => String(v)} onChange={(v, k) => { setYears(Math.round(v)); setValidKey("years", k && Number.isInteger(v)); }} />
            <NumberField id="gr-months" label="Extra months" value={months} min={0} max={11} formatLimit={(v) => String(v)} onChange={(v, k) => { setMonths(Math.round(v)); setValidKey("months", k && Number.isInteger(v)); }} />
          </div>
        </>
      }
      results={
        result ? (
          <div className="space-y-6">
            <dl className="space-y-5">
              <ResultStat label={result.meetsService ? "Gratuity" : "Gratuity by the formula"} value={result.payablePaise / 100} emphasis />
            </dl>
            <p className="text-[0.9375rem] leading-relaxed text-muted">
              {kind === "regular"
                ? `${formatRupees(wages, false)} × 15 ÷ 26 × ${result.counted} year${result.counted === 1 ? "" : "s"}. Service of ${span(years, months)} counts as ${result.counted} year${result.counted === 1 ? "" : "s"}${months > 6 ? ", because the part-year is longer than six months" : ""}.`
                : `${formatRupees(wages, false)} × 15 ÷ 26 × ${result.counted} months ÷ 12, in proportion to ${span(years, months)} worked.`}
            </p>
            {result.capped ? (
              <p className="text-[0.9375rem] leading-relaxed text-warning">
                The formula gives {formatRupees(result.formulaPaise / 100)}, but the amount under the law is limited to ₹20 lakh. Your employer may pay more under its own terms.
              </p>
            ) : null}
            {!result.meetsService ? (
              <p className="text-[0.9375rem] leading-relaxed text-warning">
                {kind === "regular"
                  ? "This is less than five years of service. Gratuity is normally not due before five years, except on death or disablement."
                  : "This is less than one year of service. A fixed-term employee qualifies after one year."}
              </p>
            ) : null}
            <p className="text-sm leading-relaxed text-muted-dim">Before tax. Gratuity up to the formula amount is tax-free for non-government employees, within a lifetime limit of ₹20 lakh.</p>
          </div>
        ) : (
          <InvalidNotice />
        )
      }
    />
  );
}
