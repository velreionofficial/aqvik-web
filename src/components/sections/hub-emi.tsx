"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { emiAmount } from "@/lib/calculators/finance";
import { formatRupees, formatShort } from "@/lib/calculators/format";

type SliderProps = {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
};

function Slider({ id, label, value, min, max, step, display, onChange }: SliderProps) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm text-muted">{label}</label>
        <output htmlFor={id} className="text-[0.9375rem] font-medium tabular-nums text-foreground">{display}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="hub-range mt-2.5 w-full"
        style={{ "--fill": `${pct}%` } as React.CSSProperties}
      />
    </div>
  );
}

/**
 * The homepage's one live moment: a working EMI calculator. Uses the same formula as
 * /tools/emi-calculator, runs in the browser, and sends nothing anywhere.
 */
export function HubEmi() {
  const [amount, setAmount] = React.useState(10_00_000);
  const [rate, setRate] = React.useState(9.5);
  const [years, setYears] = React.useState(5);

  const months = years * 12;
  const emi = emiAmount({ principal: amount, annualRatePct: rate, months });
  const total = emi * months;
  const interest = total - amount;
  const interestPct = Math.round((interest / total) * 100);

  return (
    <div className="hub-emi rounded-[1.75rem] p-6 sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[0.9375rem] font-medium text-foreground">Loan EMI, live</p>
        <p className="text-xs text-muted-dim">Runs on your phone</p>
      </div>

      <div className="mt-6 space-y-5">
        <Slider id="hub-amount" label="Loan amount" value={amount} min={50_000} max={1_00_00_000} step={50_000} display={formatShort(amount) ?? formatRupees(amount, false)} onChange={setAmount} />
        <Slider id="hub-rate" label="Interest rate (yearly)" value={rate} min={5} max={24} step={0.25} display={`${rate}%`} onChange={setRate} />
        <Slider id="hub-years" label="Tenure" value={years} min={1} max={30} step={1} display={`${years} ${years === 1 ? "year" : "years"}`} onChange={setYears} />
      </div>

      <div className="mt-7 border-t border-hairline pt-6" aria-live="polite">
        <p className="text-sm text-muted">Your EMI</p>
        <p className="mt-1 text-[2.5rem] font-semibold leading-none tracking-[-0.03em] tabular-nums text-foreground sm:text-[2.875rem]">
          {formatRupees(emi, false)}
          <span className="ml-1.5 text-base font-normal tracking-normal text-muted">/ month</span>
        </p>

        {/* Where the money goes: principal vs interest over the whole loan. */}
        <div className="mt-5 flex h-2.5 overflow-hidden rounded-full bg-white/5" role="img" aria-label={`Principal ${100 - interestPct}%, interest ${interestPct}% of everything you repay`}>
          <span className="h-full bg-primary" style={{ width: `${100 - interestPct}%` }} />
          <span className="h-full bg-[#F59E0B]" style={{ width: `${interestPct}%` }} />
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="flex items-center gap-1.5 text-muted"><span aria-hidden="true" className="size-2 rounded-full bg-primary" />Principal</dt>
            <dd className="mt-0.5 tabular-nums text-foreground">{formatRupees(amount, false)}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-muted"><span aria-hidden="true" className="size-2 rounded-full bg-[#F59E0B]" />Total interest</dt>
            <dd className="mt-0.5 tabular-nums text-foreground">{formatRupees(interest, false)}</dd>
          </div>
        </dl>
      </div>

      <Link
        href="/tools/emi-calculator"
        className="mt-7 inline-flex items-center gap-1.5 rounded-sm text-sm text-primary-soft hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        Year-by-year schedule and prepayment
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </div>
  );
}
