"use client";

import * as React from "react";

import { CalculatorShell, InvalidNotice } from "@/components/tools/calculator-shell";
import { YearBars } from "@/components/tools/charts";
import { Choice } from "@/components/tools/choice";
import { NumberField } from "@/components/tools/number-field";
import { ResultStat } from "@/components/tools/result-stat";
import { formatLimitRupees, formatRupees } from "@/lib/calculators/format";
import { NPS_RULES, npsProjection, npsSlab, type NpsSector } from "@/lib/calculators/nps";

const SECTORS = [
  { value: "non-government", label: "Private job or self" },
  { value: "government", label: "Government" },
] as const satisfies readonly { value: NpsSector; label: string }[];

type Field = "monthly" | "stepUp" | "opening" | "age" | "exitAge" | "returnPct" | "annuityShare" | "annuityRate";

export function NpsCalculator() {
  const [sector, setSector] = React.useState<NpsSector>("non-government");
  const [values, setValues] = React.useState<Record<Field, number>>({
    monthly: 5000,
    stepUp: 0,
    opening: 0,
    age: 30,
    exitAge: 60,
    returnPct: 9,
    annuityShare: NPS_RULES.minAnnuityPct["non-government"],
    annuityRate: 6,
  });
  const [valid, setValid] = React.useState<Record<Field, boolean>>({
    monthly: true,
    stepUp: true,
    opening: true,
    age: true,
    exitAge: true,
    returnPct: true,
    annuityShare: true,
    annuityRate: true,
  });

  const set = (key: Field, wholeNumber = false) => (v: number, ok: boolean) => {
    setValues((s) => ({ ...s, [key]: wholeNumber ? Math.round(v) : v }));
    setValid((s) => ({ ...s, [key]: ok && (!wholeNumber || Number.isInteger(v)) }));
  };
  const minAnnuity = NPS_RULES.minAnnuityPct[sector];
  const pickSector = (next: NpsSector) => {
    setSector(next);
    // Each kind of subscriber starts from its own minimum.
    setValues((s) => ({ ...s, annuityShare: NPS_RULES.minAnnuityPct[next] }));
    setValid((s) => ({ ...s, annuityShare: true }));
  };

  const { monthly, stepUp, opening, age, exitAge, returnPct, annuityShare, annuityRate } = values;
  const ok = Object.values(valid).every(Boolean);
  const years = exitAge - age;
  const result = React.useMemo(
    () =>
      ok && years > 0
        ? npsProjection({ monthly, stepUpPct: stepUp, opening, years, returnPct, annuitySharePct: annuityShare, annuityRatePct: annuityRate })
        : null,
    [ok, monthly, stepUp, opening, years, returnPct, annuityShare, annuityRate],
  );
  const slab = result ? npsSlab(result.corpus) : "large";

  return (
    <CalculatorShell
      inputs={
        <>
          <Choice name="nps-sector" legend="Which kind of subscriber are you?" value={sector} options={SECTORS} onChange={pickSector} />
          <NumberField id="nps-monthly" label="Contribution (per month)" prefix="₹" value={monthly} min={100} max={1000000} scale="log" formatLimit={formatLimitRupees} hint="Yours and your employer's together, if your employer also pays into NPS." onChange={set("monthly")} />
          <div className="grid gap-6 sm:grid-cols-2">
            <NumberField id="nps-age" label="Your age" value={age} min={18} max={84} formatLimit={String} onChange={set("age", true)} />
            <NumberField id="nps-exit" label="Exit at" value={exitAge} min={60} max={85} formatLimit={String} onChange={set("exitAge", true)} />
          </div>
          <NumberField id="nps-opening" label="NPS balance today" prefix="₹" value={opening} min={0} max={100000000} step={5000} formatLimit={formatLimitRupees} onChange={set("opening")} />
          <NumberField id="nps-return" label="Assumed return (per year)" suffix="%" value={returnPct} min={1} max={15} step={0.1} formatLimit={(v) => `${v}%`} hint="Your assumption. NPS returns are not fixed or guaranteed." onChange={set("returnPct")} />
          <NumberField id="nps-stepup" label="Yearly step-up (optional)" suffix="%" value={stepUp} min={0} max={25} step={0.5} formatLimit={(v) => `${v}%`} onChange={set("stepUp")} />
          {/* The key resets the box when the minimum changes with the kind of subscriber. */}
          <NumberField key={sector} id="nps-annuity-share" label="Share used for an annuity" suffix="%" value={annuityShare} min={minAnnuity} max={100} formatLimit={(v) => `${v}%`} hint={`At least ${minAnnuity}% at normal exit. A bigger share gives a smaller lump sum and a bigger pension.`} onChange={set("annuityShare")} />
          <NumberField id="nps-annuity-rate" label="Assumed annuity rate (per year)" suffix="%" value={annuityRate} min={1} max={12} step={0.1} formatLimit={(v) => `${v}%`} hint="An example figure. Ask annuity providers for current rates." onChange={set("annuityRate")} />
        </>
      }
      results={
        !ok ? (
          <InvalidNotice />
        ) : !result ? (
          <p className="text-[0.9375rem] leading-relaxed text-warning">The age at exit has to be more than your age today.</p>
        ) : (
          <div className="space-y-7">
            <dl className="space-y-5">
              <ResultStat label={`Estimated corpus at ${exitAge}`} value={result.corpus} emphasis />
              <div className="grid gap-5 sm:grid-cols-2">
                <ResultStat label="Lump sum" value={result.lumpSum} />
                <ResultStat label="Pension a month" value={result.monthlyPension} />
                <ResultStat label="Total paid in" value={result.invested} />
                <ResultStat label="Estimated growth" value={result.growth} />
              </div>
            </dl>
            <p className="text-[0.9375rem] leading-relaxed text-muted">
              {formatRupees(result.annuityPurchase, false)} ({annuityShare}% of the corpus) buys the annuity. The pension is before tax.
            </p>
            {slab === "small" ? (
              <p className="text-[0.9375rem] leading-relaxed text-muted">This corpus is ₹8 lakh or less, so the rules also let you take out all of it.</p>
            ) : slab === "middle" ? (
              <p className="text-[0.9375rem] leading-relaxed text-muted">
                This corpus is between ₹8 lakh and ₹12 lakh, so you could also take up to ₹6 lakh as a lump sum and the rest in instalments over at least six years, or as an annuity.
              </p>
            ) : null}
            {result.lumpSumAboveExempt > 0 ? (
              <p className="text-[0.9375rem] leading-relaxed text-warning">
                Tax law exempts a lump sum of up to 60% of the corpus. {formatRupees(result.lumpSumAboveExempt, false)} of this lump sum is above that, so it may be taxed as income.
              </p>
            ) : null}
            <YearBars
              caption="Money paid in and estimated growth at the end of each year"
              series={[{ label: "Paid in", color: "#22D3EE" }, { label: "Estimated growth", color: "#6366F1" }]}
              rows={result.yearly.map((row) => ({ year: row.year, values: [row.invested, Math.max(0, row.value - row.invested)] }))}
            />
          </div>
        )
      }
    />
  );
}
