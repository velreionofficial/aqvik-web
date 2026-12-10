"use client";

import * as React from "react";

import { CalculatorShell, InvalidNotice } from "@/components/tools/calculator-shell";
import { YearBars } from "@/components/tools/charts";
import { Choice } from "@/components/tools/choice";
import { NumberField } from "@/components/tools/number-field";
import { ResultStat } from "@/components/tools/result-stat";
import { formatLimitRupees, formatRupees } from "@/lib/calculators/format";
import { toBasisPoints } from "@/lib/calculators/inflation";
import {
  PPF_MAX_RUPEES,
  PPF_MIN_RUPEES,
  SSY_DEPOSIT_YEARS,
  SSY_MATURITY_YEARS,
  SSY_MAX_RUPEES,
  SSY_MIN_RUPEES,
  schemeSchedule,
  type DepositTiming,
  type SchemeResult,
} from "@/lib/calculators/small-savings";

const TIMING = [
  { value: "yearly", label: "Once a year, by 5 April" },
  { value: "monthly", label: "Every month, by the 5th" },
] as const satisfies readonly { value: DepositTiming; label: string }[];

const PPF_YEARS = [15, 20, 25, 30, 35, 40, 45, 50] as const;

function useSchemeInputs(defaultDeposit: number, defaultRate: number) {
  const [deposit, setDeposit] = React.useState(defaultDeposit);
  const [rate, setRate] = React.useState(defaultRate);
  const [timing, setTiming] = React.useState<DepositTiming>("yearly");
  const [valid, setValid] = React.useState({ deposit: true, rate: true });
  const rateBp = toBasisPoints(rate);
  return {
    deposit,
    rate,
    timing,
    setTiming,
    rateBp,
    ok: valid.deposit && valid.rate && rateBp !== null,
    onDeposit: (v: number, k: boolean) => { setDeposit(v); setValid((s) => ({ ...s, deposit: k })); },
    onRate: (v: number, k: boolean) => { setRate(v); setValid((s) => ({ ...s, rate: k })); },
  };
}

function DepositFields({
  id,
  inputs,
  min,
  max,
  rateHint,
}: {
  id: string;
  inputs: ReturnType<typeof useSchemeInputs>;
  min: number;
  max: number;
  rateHint: string;
}) {
  return (
    <>
      <NumberField id={`${id}-deposit`} label="Deposit in a year" prefix="₹" value={inputs.deposit} min={min} max={max} step={500} formatLimit={formatLimitRupees} onChange={inputs.onDeposit} />
      <div>
        <Choice name={`${id}-timing`} legend="When do you deposit?" value={inputs.timing} options={TIMING} onChange={inputs.setTiming} />
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {inputs.timing === "yearly"
            ? "The whole amount goes in at the start of the financial year and earns interest for all 12 months."
            : `That is ${formatRupees(inputs.deposit / 12, inputs.deposit % 12 !== 0)} a month. Later instalments earn interest for fewer months of the year.`}
        </p>
      </div>
      <NumberField id={`${id}-rate`} label="Interest rate (per year)" suffix="%" value={inputs.rate} min={1} max={12} step={0.05} formatLimit={(v) => `${v}%`} hint={rateHint} onChange={inputs.onRate} />
    </>
  );
}

function SchemeResults({ result, label, children }: { result: SchemeResult; label: string; children?: React.ReactNode }) {
  let deposited = 0;
  const rows = result.rows.map((row) => {
    deposited += row.depositPaise;
    return { year: row.year, values: [deposited / 100, (row.balancePaise - deposited) / 100] };
  });
  return (
    <div className="space-y-7">
      <dl className="space-y-5">
        <ResultStat label={label} value={result.maturityPaise / 100} emphasis />
        <div className="grid gap-5 sm:grid-cols-2">
          <ResultStat label="Total deposited" value={result.depositedPaise / 100} />
          <ResultStat label="Interest earned" value={result.interestPaise / 100} />
        </div>
      </dl>
      {children}
      <YearBars
        caption="Deposits and interest at the end of each year"
        series={[{ label: "Deposited", color: "#22D3EE" }, { label: "Interest", color: "#6366F1" }]}
        rows={rows}
      />
    </div>
  );
}

function SchemeTable({ result }: { result: SchemeResult }) {
  return (
    <details className="glass group rounded-2xl">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-5 text-[0.9375rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-7 [&::-webkit-details-marker]:hidden">
        Year-by-year table
        <span aria-hidden="true" className="text-muted-dim transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="overflow-x-auto px-5 pb-6 sm:px-7">
        <table className="w-full min-w-[30rem] text-left text-sm tabular-nums">
          <thead className="text-muted-dim">
            <tr className="border-b border-hairline">
              <th scope="col" className="py-2.5 pr-4 font-normal">Year</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-normal">Deposit</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-normal">Interest</th>
              <th scope="col" className="py-2.5 text-right font-normal">Balance at year end</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => (
              <tr key={row.year} className="border-b border-hairline/60 text-muted">
                <th scope="row" className="py-2.5 pr-4 font-normal text-foreground">{row.year}</th>
                <td className="py-2.5 pr-4 text-right">{formatRupees(row.depositPaise / 100, false)}</td>
                <td className="py-2.5 pr-4 text-right">{formatRupees(row.interestPaise / 100, false)}</td>
                <td className="py-2.5 text-right">{formatRupees(row.balancePaise / 100, false)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function PpfCalculator() {
  const inputs = useSchemeInputs(150000, 7.1);
  const [years, setYears] = React.useState<number>(15);
  const { ok, rateBp, deposit, timing } = inputs;

  const result = React.useMemo(
    () =>
      ok && rateBp !== null
        ? schemeSchedule({ yearlyDepositPaise: Math.round(deposit * 100), rateBp, depositYears: years, totalYears: years, timing })
        : null,
    [ok, rateBp, deposit, years, timing],
  );

  return (
    <CalculatorShell
      inputs={
        <>
          <DepositFields id="ppf" inputs={inputs} min={PPF_MIN_RUPEES} max={PPF_MAX_RUPEES} rateHint="7.1% was announced for October to December 2026. The rate is reviewed every quarter, so check the current one." />
          <div>
            <label htmlFor="ppf-years" className="mb-2 block text-[0.9375rem] font-medium">Years</label>
            <select id="ppf-years" value={years} onChange={(e) => setYears(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-background/60 px-3.5 py-2.5 text-[0.9375rem] focus:outline-none focus:ring-2 focus:ring-primary">
              {PPF_YEARS.map((y) => (
                <option key={y} value={y}>
                  {y === 15 ? "15 years (first term)" : `${y} years (extended ${(y - 15) / 5} time${y === 20 ? "" : "s"})`}
                </option>
              ))}
            </select>
            <p className="mt-2 text-sm leading-relaxed text-muted">After 15 years the account can be extended in blocks of 5 years.</p>
          </div>
        </>
      }
      results={result ? <SchemeResults result={result} label={`Balance after ${years} years`} /> : <InvalidNotice />}
      extra={result ? <SchemeTable result={result} /> : null}
    />
  );
}

export function SsyCalculator() {
  const inputs = useSchemeInputs(150000, 8.2);
  const [age, setAge] = React.useState(1);
  const [ageOk, setAgeOk] = React.useState(true);
  const { rateBp, deposit, timing } = inputs;
  const ok = inputs.ok && ageOk;

  const result = React.useMemo(
    () =>
      ok && rateBp !== null
        ? schemeSchedule({
            yearlyDepositPaise: Math.round(deposit * 100),
            rateBp,
            depositYears: SSY_DEPOSIT_YEARS,
            totalYears: SSY_MATURITY_YEARS,
            timing,
          })
        : null,
    [ok, rateBp, deposit, timing],
  );

  return (
    <CalculatorShell
      inputs={
        <>
          <DepositFields id="ssy" inputs={inputs} min={SSY_MIN_RUPEES} max={SSY_MAX_RUPEES} rateHint="8.2% was announced for October to December 2026. The rate is reviewed every quarter, so check the current one." />
          <NumberField id="ssy-age" label="Girl's age when the account opens" value={age} min={0} max={9} formatLimit={(v) => String(v)} hint="In completed years. The account can be opened until she turns 10." onChange={(v, k) => { setAge(Math.round(v)); setAgeOk(k && Number.isInteger(v)); }} />
        </>
      }
      results={
        result ? (
          <SchemeResults result={result} label={`Balance at maturity, after ${SSY_MATURITY_YEARS} years`}>
            <p className="text-[0.9375rem] leading-relaxed text-muted">
              Deposits stop after {SSY_DEPOSIT_YEARS} years, when she is about {age + SSY_DEPOSIT_YEARS}. The account matures when she is about {age + SSY_MATURITY_YEARS}.
            </p>
          </SchemeResults>
        ) : (
          <InvalidNotice />
        )
      }
      extra={result ? <SchemeTable result={result} /> : null}
    />
  );
}
