"use client";

import * as React from "react";

import { CalculatorShell, InvalidNotice } from "@/components/tools/calculator-shell";
import { DonutChart } from "@/components/tools/charts";
import { NumberField } from "@/components/tools/number-field";
import { ResultStat } from "@/components/tools/result-stat";
import { lenderRateNote } from "@/content/tools";
import { formatLimitRupees, formatRupees } from "@/lib/calculators/format";
import { toBasisPoints } from "@/lib/calculators/inflation";
import { loanEligibility } from "@/lib/calculators/loan-eligibility";

export function LoanEligibilityCalculator() {
  const [income, setIncome] = React.useState(80000);
  const [existing, setExisting] = React.useState(0);
  const [share, setShare] = React.useState(40);
  const [rate, setRate] = React.useState(8.5);
  const [years, setYears] = React.useState(20);
  const [down, setDown] = React.useState(500000);
  const [valid, setValid] = React.useState({ income: true, existing: true, share: true, rate: true, years: true, down: true });
  const setValidKey = (key: keyof typeof valid, ok: boolean) => setValid((s) => ({ ...s, [key]: ok }));

  const rateBp = toBasisPoints(rate);
  const ok = Object.values(valid).every(Boolean) && rateBp !== null && Number.isInteger(years) && Number.isInteger(share);
  const result = React.useMemo(
    () =>
      ok && rateBp !== null
        ? loanEligibility({
            incomePaise: Math.round(income * 100),
            existingEmiPaise: Math.round(existing * 100),
            shareBp: share * 100,
            rateBp,
            months: years * 12,
          })
        : null,
    [ok, income, existing, share, rateBp, years],
  );

  return (
    <CalculatorShell
      inputs={
        <>
          <NumberField id="le-income" label="Monthly take-home income" prefix="₹" value={income} min={10000} max={10000000} scale="log" formatLimit={formatLimitRupees} hint="After tax and deductions. Add a co-applicant's income if you will apply together." onChange={(v, k) => { setIncome(v); setValidKey("income", k); }} />
          <NumberField id="le-existing" label="EMIs you already pay (per month)" prefix="₹" value={existing} min={0} max={5000000} step={500} formatLimit={formatLimitRupees} onChange={(v, k) => { setExisting(v); setValidKey("existing", k); }} />
          <NumberField id="le-share" label="Share of income for all EMIs" suffix="%" value={share} min={10} max={70} formatLimit={(v) => `${v}%`} hint="Your assumption. Lenders set their own limit, often around 40% to 50%." onChange={(v, k) => { setShare(Math.round(v)); setValidKey("share", k && Number.isInteger(v)); }} />
          <NumberField id="le-rate" label="Interest rate (per year)" suffix="%" value={rate} min={1} max={30} step={0.05} formatLimit={(v) => `${v}%`} hint={lenderRateNote} onChange={(v, k) => { setRate(v); setValidKey("rate", k); }} />
          <NumberField id="le-years" label="Tenure (years)" value={years} min={1} max={30} formatLimit={(v) => `${v} years`} onChange={(v, k) => { setYears(Math.round(v)); setValidKey("years", k && Number.isInteger(v)); }} />
          <NumberField id="le-down" label="Down payment you have" prefix="₹" value={down} min={0} max={500000000} step={50000} formatLimit={formatLimitRupees} hint="Optional. Added to the loan to show a rough home budget." onChange={(v, k) => { setDown(v); setValidKey("down", k); }} />
        </>
      }
      results={
        !result ? (
          <InvalidNotice />
        ) : result.availableEmiPaise === 0 ? (
          <div className="space-y-4">
            <p className="text-[1.0625rem] font-medium text-foreground">No room for a new EMI at these numbers.</p>
            <p className="text-[0.9375rem] leading-relaxed text-muted">
              {share}% of your income is {formatRupees(result.emiLimitPaise / 100, false)} a month, and your existing EMIs already use all of it. A higher income, a higher share or lower existing EMIs would leave room.
            </p>
          </div>
        ) : (
          <div className="space-y-7">
            <dl className="space-y-5">
              <ResultStat label="Loan this income can support" value={result.loanPaise / 100} emphasis />
              <div className="grid gap-5 sm:grid-cols-2">
                <ResultStat label="EMI for the new loan" value={result.availableEmiPaise / 100} />
                <ResultStat label="Total interest over the tenure" value={result.totalInterestPaise / 100} />
              </div>
              {down > 0 ? <ResultStat label="Rough home budget (loan + down payment)" value={result.loanPaise / 100 + down} /> : null}
            </dl>
            <p className="text-[0.9375rem] leading-relaxed text-muted">
              {share}% of your income is {formatRupees(result.emiLimitPaise / 100, false)} a month for all EMIs
              {existing > 0 ? `, of which ${formatRupees(existing, false)} is already taken` : ""}.
            </p>
            <DonutChart
              label={`Loan ${formatRupees(result.loanPaise / 100)} and interest ${formatRupees(result.totalInterestPaise / 100)}`}
              parts={[
                { label: "Loan amount", value: result.loanPaise, color: "#22D3EE" },
                { label: "Interest", value: result.totalInterestPaise, color: "#6366F1" },
              ]}
            />
          </div>
        )
      }
    />
  );
}
