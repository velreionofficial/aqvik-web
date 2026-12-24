"use client";

import * as React from "react";

import { CalculatorShell, InvalidNotice } from "@/components/tools/calculator-shell";
import { YearBars } from "@/components/tools/charts";
import { Choice } from "@/components/tools/choice";
import { NumberField } from "@/components/tools/number-field";
import { ResultStat } from "@/components/tools/result-stat";
import { EPF_RATE_2025_26_BP, PF_WAGE_CEILING_PAISE, epfProjection, type EpfResult, type PfBase } from "@/lib/calculators/epf";
import { formatLimitRupees, formatRupees } from "@/lib/calculators/format";
import { toBasisPoints } from "@/lib/calculators/inflation";

const BASES = [
  { value: "full", label: "On full basic pay" },
  { value: "ceiling", label: "Up to ₹25,000" },
] as const satisfies readonly { value: PfBase; label: string }[];

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

type Field = "wages" | "age" | "retireAge" | "opening" | "raise" | "rate" | "vpf";

const rupee = (paise: number) => formatRupees(paise / 100, false);

function YearTable({ result, age }: { result: EpfResult; age: number }) {
  return (
    <details className="glass group rounded-2xl">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-5 text-[0.9375rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-7 [&::-webkit-details-marker]:hidden">
        Year-by-year table
        <span aria-hidden="true" className="text-muted-dim transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="overflow-x-auto px-5 pb-6 sm:px-7">
        <table className="w-full min-w-[38rem] text-left text-sm tabular-nums">
          <thead className="text-muted-dim">
            <tr className="border-b border-hairline">
              <th scope="col" className="py-2.5 pr-4 font-normal">Age</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-normal">Basic pay a month</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-normal">You paid</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-normal">Employer paid</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-normal">Interest</th>
              <th scope="col" className="py-2.5 text-right font-normal">Balance</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => (
              <tr key={row.year} className="border-b border-hairline/60 text-muted">
                <th scope="row" className="py-2.5 pr-4 font-normal text-foreground">{age + row.year}</th>
                <td className="py-2.5 pr-4 text-right">{rupee(row.wagesPaise)}</td>
                <td className="py-2.5 pr-4 text-right">{rupee(row.employeePaise)}</td>
                <td className="py-2.5 pr-4 text-right">{rupee(row.employerPaise)}</td>
                <td className="py-2.5 pr-4 text-right">{rupee(row.interestPaise)}</td>
                <td className="py-2.5 text-right">{rupee(row.balancePaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function EpfCalculator() {
  const [values, setValues] = React.useState<Record<Field, number>>({
    wages: 25000,
    age: 25,
    retireAge: 58,
    opening: 0,
    raise: 5,
    rate: EPF_RATE_2025_26_BP / 100,
    vpf: 0,
  });
  const [valid, setValid] = React.useState<Record<Field, boolean>>({ wages: true, age: true, retireAge: true, opening: true, raise: true, rate: true, vpf: true });
  const [base, setBase] = React.useState<PfBase>("full");
  const [eps, setEps] = React.useState<"yes" | "no">("yes");

  const set = (key: Field, wholeNumber = false) => (v: number, ok: boolean) => {
    setValues((s) => ({ ...s, [key]: wholeNumber ? Math.round(v) : v }));
    setValid((s) => ({ ...s, [key]: ok && (!wholeNumber || Number.isInteger(v)) }));
  };

  const { wages, age, retireAge, opening, raise, rate, vpf } = values;
  const raiseBp = toBasisPoints(raise);
  const rateBp = toBasisPoints(rate);
  const ok = Object.values(valid).every(Boolean) && raiseBp !== null && rateBp !== null;
  const years = retireAge - age;

  const result = React.useMemo(
    () =>
      ok && years > 0
        ? epfProjection({
            wagesPaise: Math.round(wages * 100),
            years,
            openingPaise: Math.round(opening * 100),
            raiseBp,
            rateBp,
            base,
            epsMember: eps === "yes",
            vpfPaise: Math.round(vpf * 100),
          })
        : null,
    [ok, wages, years, opening, raiseBp, rateBp, base, eps, vpf],
  );

  let paidIn = result ? result.openingPaise : 0;
  const bars = result
    ? result.rows.map((row) => {
        paidIn += row.employeePaise + row.employerPaise;
        return { year: row.year, values: [paidIn / 100, (row.balancePaise - paidIn) / 100] };
      })
    : [];

  return (
    <CalculatorShell
      inputs={
        <>
          <NumberField id="epf-wages" label="Basic pay + DA (per month)" prefix="₹" value={wages} min={1000} max={1000000} scale="log" formatLimit={formatLimitRupees} hint="From your payslip. Leave out HRA and other allowances." onChange={set("wages")} />
          <div className="grid gap-6 sm:grid-cols-2">
            <NumberField id="epf-age" label="Your age" value={age} min={18} max={57} formatLimit={String} onChange={set("age", true)} />
            <NumberField id="epf-retire" label="Retire at" value={retireAge} min={40} max={60} formatLimit={String} onChange={set("retireAge", true)} />
          </div>
          <NumberField id="epf-opening" label="PF balance today" prefix="₹" value={opening} min={0} max={50000000} step={5000} formatLimit={formatLimitRupees} hint="Your share and your employer's share together, from your passbook. Leave out the pension column." onChange={set("opening")} />
          <NumberField id="epf-raise" label="Yearly raise in basic pay" suffix="%" value={raise} min={0} max={20} step={0.5} formatLimit={(v) => `${v}%`} onChange={set("raise")} />
          <NumberField id="epf-rate" label="Interest rate (per year)" suffix="%" value={rate} min={1} max={12} step={0.05} formatLimit={(v) => `${v}%`} hint="8.25% was declared for 2025-26. The rate is declared again for each year." onChange={set("rate")} />
          <div>
            <Choice name="epf-base" legend="PF is deducted" value={base} options={BASES} onChange={setBase} />
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {base === "full"
                ? "12% of your whole basic pay, from you and from your employer."
                : "12% of basic pay up to the ₹25,000 wage ceiling, so at most ₹3,000 a month from each side."}
            </p>
          </div>
          <div>
            <Choice name="epf-eps" legend="Are you in the pension scheme (EPS)?" value={eps} options={YES_NO} onChange={setEps} />
            <p className="mt-2 text-sm leading-relaxed text-muted">Yes, if your PF passbook shows amounts in the pension column.</p>
          </div>
          <NumberField id="epf-vpf" label="Voluntary PF (per month, optional)" prefix="₹" value={vpf} min={0} max={500000} step={500} formatLimit={formatLimitRupees} hint="Anything you pay above your own 12%." onChange={set("vpf")} />
        </>
      }
      results={
        !ok ? (
          <InvalidNotice />
        ) : !result ? (
          <p className="text-[0.9375rem] leading-relaxed text-warning">The retirement age has to be more than your age today.</p>
        ) : (
          <div className="space-y-7">
            <dl className="space-y-5">
              <ResultStat label={`EPF balance at ${retireAge}`} value={result.balancePaise / 100} emphasis />
              <div className="grid gap-5 sm:grid-cols-2">
                {result.openingPaise > 0 ? <ResultStat label="Balance today" value={result.openingPaise / 100} /> : null}
                <ResultStat label="You pay" value={result.employeePaise / 100} />
                <ResultStat label="Employer pays into EPF" value={result.employerPaise / 100} />
                <ResultStat label="Interest" value={result.interestPaise / 100} />
              </div>
            </dl>
            <p className="text-[0.9375rem] leading-relaxed text-muted">
              This year, each month: {rupee(result.monthly.employeePaise)} from you{vpf > 0 ? ` plus ${formatRupees(vpf, false)} voluntary` : ""} and {rupee(result.monthly.employerEpfPaise)} from your employer go to EPF
              {result.monthly.epsPaise > 0 ? `, and ${rupee(result.monthly.epsPaise)} from your employer goes to the pension scheme` : ""}.
            </p>
            {result.epsPaise > 0 ? (
              <p className="text-[0.9375rem] leading-relaxed text-muted">
                Over {years} year{years === 1 ? "" : "s"}, {rupee(result.epsPaise)} goes to the pension scheme (EPS). It is not part of the balance above; it counts towards a monthly pension from EPFO.
              </p>
            ) : null}
            {eps === "yes" && Math.round(wages * 100) > PF_WAGE_CEILING_PAISE ? (
              <p className="text-sm leading-relaxed text-muted-dim">
                Your pay is above ₹25,000. If you joined on pay above the ceiling, you may not be in the pension scheme; then choose No.
              </p>
            ) : null}
            <YearBars
              caption="Money paid in and interest at the end of each year"
              series={[{ label: "Paid in", color: "#22D3EE" }, { label: "Interest", color: "#6366F1" }]}
              rows={bars}
            />
          </div>
        )
      }
      extra={result ? <YearTable result={result} age={age} /> : null}
    />
  );
}
