"use client";

import * as React from "react";
import Link from "next/link";

import { CalculatorShell, InvalidNotice } from "@/components/tools/calculator-shell";
import { DonutChart } from "@/components/tools/charts";
import { Choice } from "@/components/tools/choice";
import { NumberField } from "@/components/tools/number-field";
import { ResultStat } from "@/components/tools/result-stat";
import { formatLimitRupees, formatRupees } from "@/lib/calculators/format";
import { salaryBreakup, type PfChoice, type Regime } from "@/lib/calculators/salary";
import { cn } from "@/lib/utils";

const PF_OPTIONS = [
  { value: "full", label: "On full basic pay" },
  { value: "ceiling", label: "Up to ₹25,000" },
  { value: "none", label: "No PF" },
] as const satisfies readonly { value: PfChoice; label: string }[];

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

const REGIMES = [
  { value: "new", label: "New regime" },
  { value: "old", label: "Old regime" },
] as const satisfies readonly { value: Regime; label: string }[];

type Field = "ctc" | "basicPct" | "variablePay" | "professionalTax" | "hraExempt" | "other80C" | "otherDeductions";

const rupee = (v: number) => formatRupees(v, false);

/** A list of amounts; negative values are shown as "− ₹…", and a strong row is a subtotal. */
function Rows({ rows }: { rows: readonly (readonly [label: string, value: number, strong?: boolean])[] }) {
  return (
    <dl className="space-y-1.5 text-sm">
      {rows.map(([label, value, strong]) => (
        <div key={label} className={cn("flex justify-between gap-3", strong && "border-t border-white/10 pt-1.5 font-medium")}>
          <dt className={strong ? "text-foreground" : "text-muted"}>{label}</dt>
          <dd className="tabular-nums text-foreground">{Math.round(value) < 0 ? `− ${rupee(-value)}` : rupee(Math.abs(value))}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SalaryCalculator() {
  const [values, setValues] = React.useState<Record<Field, number>>({
    ctc: 1000000,
    basicPct: 50,
    variablePay: 0,
    professionalTax: 200,
    hraExempt: 0,
    other80C: 0,
    otherDeductions: 0,
  });
  const [valid, setValid] = React.useState<Record<Field, boolean>>({
    ctc: true,
    basicPct: true,
    variablePay: true,
    professionalTax: true,
    hraExempt: true,
    other80C: true,
    otherDeductions: true,
  });
  const [pf, setPf] = React.useState<PfChoice>("full");
  const [employerPfInCtc, setEmployerPfInCtc] = React.useState<"yes" | "no">("yes");
  const [gratuityInCtc, setGratuityInCtc] = React.useState<"yes" | "no">("yes");
  const [regime, setRegime] = React.useState<Regime>("new");

  const set = (key: Field) => (v: number, ok: boolean) => {
    setValues((s) => ({ ...s, [key]: v }));
    setValid((s) => ({ ...s, [key]: ok }));
  };

  // The old-regime boxes are hidden under the new regime, so they cannot block the result.
  const ok = (["ctc", "basicPct", "variablePay", "professionalTax"] as const).every((k) => valid[k]) &&
    (regime === "new" || (valid.hraExempt && valid.other80C && valid.otherDeductions));

  const result = React.useMemo(
    () =>
      ok
        ? salaryBreakup({
            ctc: values.ctc,
            basicPct: values.basicPct,
            pf,
            employerPfInCtc: employerPfInCtc === "yes",
            gratuityInCtc: gratuityInCtc === "yes",
            variablePay: values.variablePay,
            professionalTaxMonth: values.professionalTax,
            regime,
            hraExempt: values.hraExempt,
            other80C: values.other80C,
            otherDeductions: values.otherDeductions,
          })
        : null,
    [ok, values, pf, employerPfInCtc, gratuityInCtc, regime],
  );

  const money = (id: Field, label: string, max: number, hint?: string) => (
    <NumberField id={`sal-${id}`} label={label} prefix="₹" value={values[id]} min={0} max={max} step={1000} formatLimit={formatLimitRupees} hint={hint} onChange={set(id)} />
  );

  const usable = result && !result.basicExceedsFixed ? result : null;
  const outsideSalary = usable ? values.ctc - usable.grossYear : 0;
  const otherRegime = regime === "new" ? "old" : "new";
  const otherTax = usable ? (regime === "new" ? usable.oldRegimeTax : usable.newRegimeTax) : 0;

  return (
    <CalculatorShell
      inputs={
        <>
          <NumberField id="sal-ctc" label="CTC (per year)" prefix="₹" value={values.ctc} min={60000} max={100000000} scale="log" formatLimit={formatLimitRupees} hint="The yearly cost-to-company figure in your offer letter." onChange={set("ctc")} />
          <NumberField id="sal-basic" label="Basic pay + DA, as a share of CTC" suffix="%" value={values.basicPct} min={10} max={100} step={1} formatLimit={(v) => `${v}%`} hint="Often 40% to 50%. The wage code expects basic pay plus DA to be at least half of your pay. Use the figure from your payslip." onChange={set("basicPct")} />
          <div>
            <Choice name="sal-pf" legend="PF is deducted" value={pf} options={PF_OPTIONS} onChange={setPf} />
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {pf === "full"
                ? "12% of your whole basic pay, from you and from your employer."
                : pf === "ceiling"
                  ? "12% of basic pay up to the ₹25,000 wage ceiling, so at most ₹3,000 a month from each side."
                  : "For a job that is not covered by PF."}
            </p>
          </div>
          {pf !== "none" ? (
            <Choice name="sal-employer-pf" legend="Is your employer's PF share inside your CTC?" value={employerPfInCtc} options={YES_NO} onChange={setEmployerPfInCtc} />
          ) : null}
          <Choice name="sal-gratuity" legend="Is gratuity inside your CTC?" value={gratuityInCtc} options={YES_NO} onChange={setGratuityInCtc} />
          {money("variablePay", "Variable pay or bonus in the CTC (per year)", 100000000, "Pay that is counted in your CTC but not paid every month. Leave at 0 if there is none.")}
          <NumberField id="sal-pt" label="Professional tax (per month)" prefix="₹" value={values.professionalTax} min={0} max={2500} step={10} formatLimit={formatLimitRupees} hint="Set by your State: often ₹200 a month, and nothing in some States. Check your payslip." onChange={set("professionalTax")} />
          <div>
            <Choice name="sal-regime" legend="Income tax regime" value={regime} options={REGIMES} onChange={setRegime} />
            {regime === "new" ? (
              <p className="mt-2 text-sm leading-relaxed text-muted">Have HRA, 80C savings or a home loan? Choose the old regime to enter them and compare.</p>
            ) : null}
          </div>
          {regime === "old" ? (
            <fieldset className="space-y-8 border-t border-white/10 pt-6">
              <legend className="text-[0.9375rem] font-medium text-foreground">Old regime: your deductions for the year</legend>
              {money("hraExempt", "HRA exemption", 10000000, "The tax-free part of your house rent allowance. Our HRA calculator works it out.")}
              {money("other80C", "80C savings besides your PF", 10000000, "PPF, ELSS, life insurance, tuition fees and similar. Your own PF is added for you; the total is capped at ₹1,50,000.")}
              {money("otherDeductions", "Other deductions", 10000000, "Health insurance (80D), home-loan interest, NPS and similar. Enter only the amount you can claim.")}
            </fieldset>
          ) : null}
        </>
      }
      results={
        !result ? (
          <InvalidNotice />
        ) : !usable ? (
          <p className="text-[0.9375rem] leading-relaxed text-warning">
            The basic pay comes to more than your fixed pay. Lower the basic share or the variable pay to see the result.
          </p>
        ) : (
          <div className="space-y-6">
            <dl className="space-y-5">
              <ResultStat label="In-hand salary a month" value={usable.inHandMonth} emphasis />
              <div className="grid gap-5 sm:grid-cols-2">
                {usable.variablePay > 0 ? <ResultStat label="Variable pay after tax" value={usable.variableInHand} /> : null}
                <ResultStat label="In-hand for the year" value={usable.inHandYear} />
              </div>
            </dl>

            <div>
              <h3 className="mb-2.5 text-[0.9375rem] font-medium text-foreground">A normal month</h3>
              <Rows
                rows={[
                  ["Gross pay", (usable.grossYear - usable.variablePay) / 12],
                  ...(usable.employeePfMonth > 0 ? ([["Your PF", -usable.employeePfMonth]] as const) : []),
                  ...(usable.professionalTaxYear > 0 ? ([["Professional tax", -usable.professionalTaxYear / 12]] as const) : []),
                  [`Income tax, ${regime} regime`, -(usable.taxYear - usable.taxOnVariable) / 12],
                  ["In-hand", usable.inHandMonth, true],
                ]}
              />
            </div>

            {usable.taxYear === 0 ? (
              <p className="text-[0.9375rem] leading-relaxed text-muted">No income tax is due on this pay under the {regime} regime.</p>
            ) : null}
            {regime === "old" ? (
              <p className="text-[0.9375rem] leading-relaxed text-muted">
                {otherTax === usable.taxYear
                  ? "The new regime gives the same tax on this pay."
                  : `Under the ${otherRegime} regime the tax for the year would be ${rupee(otherTax)}, which is ${rupee(Math.abs(otherTax - usable.taxYear))} ${otherTax < usable.taxYear ? "less" : "more"}.`}
              </p>
            ) : null}
            {usable.employeePfMonth > 0 ? (
              <p className="text-[0.9375rem] leading-relaxed text-muted">
                {rupee(usable.employeePfMonth * 2)} a month goes to PF and pension in your name: {rupee(usable.employeePfMonth)} from your pay and {rupee(usable.employeePfMonth)} from your employer.{" "}
                <Link href="/tools/epf-calculator" className="rounded-sm text-primary-soft underline-offset-4 hover:underline">
                  See what it may grow to
                </Link>
                .
              </p>
            ) : null}
            {values.basicPct < 50 ? (
              <p className="text-sm leading-relaxed text-muted-dim">
                Basic pay is under half of the CTC here. Under the wage code, PF and gratuity may be worked out on a higher figure, which would lower the in-hand pay a little.
              </p>
            ) : null}
          </div>
        )
      }
      extra={
        usable ? (
          <div className="glass rounded-2xl p-5 sm:p-7">
            <h3 className="text-[0.9375rem] font-medium text-foreground">Where your CTC goes in a year</h3>
            <div className="mt-5 grid gap-8 lg:grid-cols-2 lg:items-center">
              <DonutChart
                label="Share of the CTC that is in-hand pay, PF, tax and amounts paid for you"
                parts={[
                  { label: "In-hand pay", value: usable.inHandYear, color: "#22D3EE" },
                  { label: "Your PF", value: usable.employeePfYear, color: "#6366F1" },
                  { label: "Employer's PF and gratuity", value: outsideSalary, color: "#A5B4FC" },
                  { label: "Income tax and professional tax", value: usable.taxYear + usable.professionalTaxYear, color: "#F5B34A" },
                ].filter((part) => part.value > 0)}
              />
              <Rows
                rows={[
                  ["CTC", values.ctc],
                  ...(employerPfInCtc === "yes" && usable.employerPfYear > 0 ? ([["Employer's PF share", -usable.employerPfYear]] as const) : []),
                  ...(usable.gratuityYear > 0 ? ([["Gratuity", -usable.gratuityYear]] as const) : []),
                  ["Gross salary", usable.grossYear, true],
                  ...(usable.employeePfYear > 0 ? ([["Your PF", -usable.employeePfYear]] as const) : []),
                  ...(usable.professionalTaxYear > 0 ? ([["Professional tax", -usable.professionalTaxYear]] as const) : []),
                  [`Income tax, ${regime} regime`, -usable.taxYear],
                  ["In-hand for the year", usable.inHandYear, true],
                ]}
              />
            </div>
          </div>
        ) : null
      }
    />
  );
}
