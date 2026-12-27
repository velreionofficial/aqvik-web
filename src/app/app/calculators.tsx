"use client";

/** Calculators (S119): a truck owner's own, worked out on the page as it is typed, and the free ones of aqvik.com. Nothing is saved. */
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";

import { CALCS, calcRows, calcStart, calcText, type CalcId } from "@/lib/app/core/truckCalc";
import { formatRupees, type PackId } from "@/lib/app/profiles";
import { calculatorsFor } from "@/lib/app/tabs";
import { field } from "./entry";
import { Panel } from "./home";
import { useSay, useWork } from "./work";

function TruckCalculators() {
  const { lang } = useWork(); const t = useSay(); const [id, setId] = useState<CalcId>("trip");
  // What was typed stays when another one is opened and this one again.
  const [typed, setTyped] = useState<Partial<Record<CalcId, Record<string, string>>>>({});
  const calc = CALCS.find((c) => c.id === id) ?? CALCS[0]; if (!calc) return null;
  const v = typed[id] ?? calcStart(calc); const rows = calcRows(id, v, lang, formatRupees);
  return <>
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">{CALCS.map((c) => <button key={c.id} type="button" aria-pressed={c.id === id} onClick={() => setId(c.id)} className={`min-h-11 whitespace-nowrap rounded-xl border px-4 text-sm ${c.id === id ? "border-primary bg-primary/10 text-foreground" : "border-hairline-strong text-muted hover:text-foreground"}`}>{calcText(lang, c.title)}</button>)}</div>
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-5">
      <Panel title={calcText(lang, calc.title)}>
        <p className="mb-4 text-sm text-muted">{calcText(lang, calc.about)}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{calc.fields.filter((f) => !f.show || f.show(v)).map((f) => { const set = (x: string) => setTyped({ ...typed, [id]: { ...v, [f.k]: x } }); return (
          <label key={f.k} className={`grid min-w-0 content-end gap-1.5 text-sm text-muted ${f.choices ? "col-span-2 sm:col-span-3" : ""}`}>{calcText(lang, f.label)}
            {f.choices ? <select value={v[f.k] ?? ""} onChange={(e) => set(e.target.value)} className={field}>{f.choices.map(([x, l]) => <option key={x} value={x}>{calcText(lang, l)}</option>)}</select> : <input value={v[f.k] ?? ""} onChange={(e) => set(e.target.value)} inputMode="decimal" maxLength={12} autoComplete="off" className={`${field} tabular-nums`} />}
            {f.hint ? <span className="text-xs">{calcText(lang, f.hint)}</span> : null}</label>); })}</div>
      </Panel>
      <Panel title={t("Answer", "Jawab", "जवाब")} className="lg:sticky lg:top-20">
        <div aria-live="polite">{rows.length === 0 ? <p className="py-2 text-sm text-muted">{t("Fill in the boxes and it works out here.", "Upar bharo, yahan hisaab aa jayega.", "ऊपर भरें, यहाँ हिसाब आ जाएगा।")}</p> : <dl>{rows.map((r) => <div key={r.label} className={`flex items-baseline justify-between gap-3 border-t border-hairline py-2.5 first:border-0 ${r.kind ? "text-base font-semibold" : "text-sm"}`}><dt className={r.kind ? "" : "text-muted"}>{r.label}</dt><dd className={`shrink-0 tabular-nums ${r.kind === "bad" ? "text-red-400" : r.kind === "good" ? "text-emerald-400" : ""}`}>{r.value}</dd></div>)}</dl>}</div>
      </Panel>
    </div></>;
}

export function CalculatorsPage({ packId }: { packId: PackId }) {
  const t = useSay();
  return (
    <div className="grid gap-4 lg:gap-5">
      {packId === "transport" ? <TruckCalculators /> : null}
      <Panel title={packId === "transport" ? t("More calculators", "Aur calculator", "और कैलकुलेटर") : t("Calculators", "Calculator", "कैलकुलेटर")}>
        <p className="mb-3 text-sm text-muted">{t("Free, on aqvik.com. They open in a new tab and keep nothing.", "Free, aqvik.com par. Naye tab mein khulte hain, kuch save nahi hota.", "मुफ़्त, aqvik.com पर। नए टैब में खुलते हैं, कुछ सेव नहीं होता।")}</p>
        <div className="grid gap-2 sm:grid-cols-2">{calculatorsFor(packId).map((c) => <a key={c.slug} href={`/tools/${c.slug}`} target="_blank" rel="noopener" className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-hairline px-4 text-sm hover:border-hairline-strong">{c.label}<ArrowUpRight aria-hidden="true" className="size-4 text-muted-dim" /></a>)}</div>
      </Panel>
    </div>
  );
}
