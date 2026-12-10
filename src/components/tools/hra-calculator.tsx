"use client";

import * as React from "react";

import { CalculatorShell, InvalidNotice } from "@/components/tools/calculator-shell";
import { Choice } from "@/components/tools/choice";
import { NumberField } from "@/components/tools/number-field";
import { ResultStat } from "@/components/tools/result-stat";
import { formatLimitRupees, formatRupees } from "@/lib/calculators/format";
import { HRA_FIFTY_PERCENT_CITIES, hraExemption, type HraLimit } from "@/lib/calculators/hra";
import { cn } from "@/lib/utils";

const CITY = [
  { value: "fifty", label: "One of the 8 cities (50%)" },
  { value: "forty", label: "Any other place (40%)" },
] as const;
type City = (typeof CITY)[number]["value"];

const WHY: Record<HraLimit, string> = {
  received: "The HRA you receive is the lowest of the three, so all of it is tax-free.",
  rent: "Rent minus 10% of salary is the lowest of the three, so it decides the tax-free amount.",
  salary: "The share of salary allowed for your city is the lowest of the three, so it decides the tax-free amount.",
};

export function HraCalculator() {
  const [salary, setSalary] = React.useState(50000);
  const [hra, setHra] = React.useState(25000);
  const [rent, setRent] = React.useState(20000);
  const [city, setCity] = React.useState<City>("fifty");
  const [valid, setValid] = React.useState({ salary: true, hra: true, rent: true });
  const setValidKey = (key: keyof typeof valid, ok: boolean) => setValid((s) => ({ ...s, [key]: ok }));

  const ok = Object.values(valid).every(Boolean);
  const result = React.useMemo(
    () =>
      ok
        ? hraExemption({
            salaryPaise: Math.round(salary * 100),
            hraPaise: Math.round(hra * 100),
            rentPaise: Math.round(rent * 100),
            fiftyPercentCity: city === "fifty",
          })
        : null,
    [ok, salary, hra, rent, city],
  );

  const limits: { key: HraLimit; label: string; paise: number }[] = result
    ? [
        { key: "received", label: "(a) HRA received", paise: result.receivedPaise },
        { key: "rent", label: "(b) Rent paid − 10% of salary", paise: result.rentOverTenPaise },
        { key: "salary", label: `(c) ${city === "fifty" ? "50%" : "40%"} of salary`, paise: result.salarySharePaise },
      ]
    : [];

  return (
    <CalculatorShell
      inputs={
        <>
          <NumberField id="hra-salary" label="Basic salary + DA (per month)" prefix="₹" value={salary} min={1000} max={10000000} scale="log" formatLimit={formatLimitRupees} hint="Include dearness allowance only if your terms of employment provide for it, and commission paid as a fixed percentage of turnover." onChange={(v, k) => { setSalary(v); setValidKey("salary", k); }} />
          <NumberField id="hra-received" label="HRA received (per month)" prefix="₹" value={hra} min={0} max={5000000} step={500} formatLimit={formatLimitRupees} onChange={(v, k) => { setHra(v); setValidKey("hra", k); }} />
          <NumberField id="hra-rent" label="Rent you pay (per month)" prefix="₹" value={rent} min={0} max={5000000} step={500} formatLimit={formatLimitRupees} onChange={(v, k) => { setRent(v); setValidKey("rent", k); }} />
          <div>
            <Choice name="hra-city" legend="Where is the rented home?" value={city} options={CITY} onChange={setCity} />
            <p className="mt-2 text-sm leading-relaxed text-muted">The 8 cities: {HRA_FIFTY_PERCENT_CITIES.join(", ")}.</p>
          </div>
        </>
      }
      results={
        result ? (
          <div className="space-y-7">
            <dl className="space-y-5">
              <ResultStat label="Tax-free HRA for the year" value={result.exemptPaise / 100} emphasis />
              <div className="grid gap-5 sm:grid-cols-2">
                <ResultStat label="Tax-free per month" value={result.exemptPaise / 1200} />
                <ResultStat label="Taxable HRA for the year" value={result.taxablePaise / 100} />
              </div>
            </dl>
            <div>
              <p className="text-sm text-muted">The three limits, for 12 months</p>
              <ul className="mt-3 divide-y divide-hairline/60 border-y border-hairline/60 text-[0.9375rem]">
                {limits.map((l) => (
                  <li key={l.key} className={cn("flex items-center justify-between gap-4 py-2.5", l.key === result.limit ? "text-foreground" : "text-muted")}>
                    <span>
                      {l.label}
                      {l.key === result.limit ? <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary-soft">lowest</span> : null}
                    </span>
                    <span className="tabular-nums">{formatRupees(l.paise / 100, false)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[0.9375rem] leading-relaxed text-muted">
              {result.exemptPaise === 0
                ? rent === 0
                  ? "No rent is paid, so nothing is tax-free."
                  : hra === 0
                    ? "No HRA is received, so there is nothing to exempt."
                    : "Your rent is not more than 10% of salary, so nothing is tax-free."
                : WHY[result.limit]}
            </p>
            <p className="text-sm leading-relaxed text-muted-dim">Only under the old tax regime. Under the new regime the whole HRA is taxable.</p>
          </div>
        ) : (
          <InvalidNotice />
        )
      }
    />
  );
}
