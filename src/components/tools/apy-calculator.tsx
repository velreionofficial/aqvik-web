"use client";

import * as React from "react";

import { CalculatorShell, InvalidNotice } from "@/components/tools/calculator-shell";
import { Choice } from "@/components/tools/choice";
import { NumberField } from "@/components/tools/number-field";
import { APY_MAX_AGE, APY_MIN_AGE, APY_PENSIONS, apyChart, apyPlan, type ApyPension } from "@/lib/calculators/apy";
import { formatRupees } from "@/lib/calculators/format";
import { cn } from "@/lib/utils";

const rupee = (v: number) => formatRupees(v, false);

const PENSIONS = [
  { value: "1000", label: "₹1,000" },
  { value: "2000", label: "₹2,000" },
  { value: "3000", label: "₹3,000" },
  { value: "4000", label: "₹4,000" },
  { value: "5000", label: "₹5,000" },
] as const satisfies readonly { value: `${ApyPension}`; label: string }[];

const CHARTS = APY_PENSIONS.map((p) => apyChart(p));

/** Whole-rupee figure: every amount in the scheme's chart is a whole rupee. */
function Stat({ label, value, emphasis = false }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={cn("mt-1.5 tabular-nums tracking-tight text-foreground", emphasis ? "text-[1.75rem] font-semibold sm:text-[2rem]" : "text-xl font-medium")}>{value}</dd>
    </div>
  );
}

export function ApyCalculator() {
  const [age, setAge] = React.useState(25);
  const [ageOk, setAgeOk] = React.useState(true);
  const [pension, setPension] = React.useState<`${ApyPension}`>("5000");
  const chosen = Number(pension) as ApyPension;
  const plan = ageOk ? apyPlan(age, chosen) : null;

  return (
    <CalculatorShell
      inputs={
        <>
          <NumberField id="apy-age" label="Age when you join" value={age} min={APY_MIN_AGE} max={APY_MAX_AGE} formatLimit={String} hint="In completed years. The scheme is open from 18 to 40." onChange={(v, k) => { setAge(Math.round(v)); setAgeOk(k && Number.isInteger(v)); }} />
          <Choice name="apy-pension" legend="Pension you want a month, from age 60" value={pension} options={PENSIONS} onChange={setPension} />
          <p className="text-sm leading-relaxed text-muted">A person who is or has been an income-tax payer cannot join the scheme.</p>
        </>
      }
      results={
        plan ? (
          <div className="space-y-6">
            <dl className="space-y-5">
              <Stat label="You pay a month" value={rupee(plan.monthly)} emphasis />
              <div className="grid gap-5 sm:grid-cols-2">
                <Stat label="Years you pay" value={`${plan.years} years`} />
                <Stat label="Total you pay by 60" value={rupee(plan.totalPaid)} />
                <Stat label="Pension a month from 60" value={rupee(plan.pension)} />
                <Stat label="Returned to the nominee" value={rupee(plan.corpusToNominee)} />
              </div>
            </dl>
            <p className="text-[0.9375rem] leading-relaxed text-muted">
              The pension is paid for life, then to your spouse for life. The nominee gets the last amount after both.
            </p>
            {plan.monthlyNextYear !== null ? (
              <p className="text-[0.9375rem] leading-relaxed text-muted">
                If you join one year later, at {plan.age + 1}, the same pension costs {rupee(plan.monthlyNextYear)} a month.
              </p>
            ) : null}
            <p className="text-sm leading-relaxed text-muted-dim">The pension amount is fixed and does not rise with prices.</p>
          </div>
        ) : (
          <InvalidNotice />
        )
      }
      extra={
        <details className="glass group rounded-2xl">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-5 text-[0.9375rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-7 [&::-webkit-details-marker]:hidden">
            Full chart: monthly contribution for every age
            <span aria-hidden="true" className="text-muted-dim transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <div className="overflow-x-auto px-5 pb-6 sm:px-7">
            <table className="w-full min-w-[34rem] text-left text-sm tabular-nums">
              <caption className="sr-only">Monthly contribution by age of joining, for each monthly pension</caption>
              <thead className="text-muted-dim">
                <tr className="border-b border-hairline">
                  <th scope="col" className="py-2.5 pr-4 font-normal">Age</th>
                  <th scope="col" className="py-2.5 pr-4 text-right font-normal">Years</th>
                  {APY_PENSIONS.map((p) => (
                    <th key={p} scope="col" className="py-2.5 pr-4 text-right font-normal">{rupee(p)} pension</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CHARTS[0]!.map((row, i) => (
                  <tr key={row.age} className={cn("border-b border-hairline/60 text-muted", plan?.age === row.age && "bg-primary/10")}>
                    <th scope="row" className="py-2.5 pr-4 font-normal text-foreground">{row.age}</th>
                    <td className="py-2.5 pr-4 text-right">{row.years}</td>
                    {CHARTS.map((chart, c) => (
                      <td key={APY_PENSIONS[c]} className={cn("py-2.5 pr-4 text-right", plan?.age === row.age && APY_PENSIONS[c] === chosen && "font-medium text-foreground")}>
                        {rupee(chart[i]!.monthly)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      }
    />
  );
}
