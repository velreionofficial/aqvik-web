"use client";

/** A customer's hisaab on their page (S115): supply, other charges, money received and what is left, one paper for all of it, and what still has to be put right. */
import { FileText, TriangleAlert } from "lucide-react";

import { paperOf, type Business } from "@/lib/app/billPrint";
import { accountHtml, customerAccount } from "@/lib/app/core/account";
import { asPayment, billMissing, khataRows, looseEnds, type BookBill, type BookTrip } from "@/lib/app/customerBook";
import type { OParty } from "@/lib/app/overview";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { word } from "@/lib/app/words";
import { primary } from "./details";
import { Panel } from "./home";
import { GaveButton } from "./supply";
import { tripsOnKhata } from "@/lib/app/core/supplyHelp";
import { ActionForm, Confirm, hasAllSince, rs, Sheet, small, useSay, useSheet, useWork } from "./work";

export function CustomerAccount({ person, business, bills, trips, onBill }: { person: OParty; business: Business; bills: readonly BookBill[]; trips: readonly BookTrip[]; onBill: (() => void) | null }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"paper" | "sales" | "bills">();
  const book = w.book(person.id); const all = customerAccount(book, "0000-00-00", w.today); const k = (x: Parameters<typeof word>[1]) => word(w.lang, x);
  const on = tripsOnKhata(khataRows(w.entries), person.id); const lost = (b: BookBill) => billMissing(b, on, false);
  const loose = looseEnds(person.id, w.entries, bills, trips, (day) => hasAllSince(w, day));
  const first = [...all.supply.map((s) => s.load.date), ...all.other.map((o) => o.date), ...all.payments.map((p) => p.date)].filter(Boolean).sort()[0] ?? w.today;
  const sum = (list: ReadonlyArray<{ amount: number }>) => list.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const line = "flex justify-between gap-3 border-t border-hairline py-2.5 text-sm first:border-0";
  const warn = "mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-warning/10 px-3 py-2.5 text-sm";
  return (
    <Panel title={t("Account", "Poora hisaab", "पूरा हिसाब")} action={<div className="flex flex-wrap gap-2"><GaveButton person={person} /><button type="button" onClick={() => show("paper")} className={primary}><FileText aria-hidden="true" className="size-4" />{t("Statement PDF", "Hisaab ka PDF", "हिसाब का PDF")}</button></div>}>
      <dl className="max-w-xl">
        {all.openingPaise !== 0 ? <div className={line}><dt className="text-muted">{k("older")}</dt><dd className="tabular-nums">{rs(all.openingPaise)}</dd></div> : null}
        <div className={line}><dt className="text-muted">{k("supplyWord")}{all.supply.length > 0 ? ` (${all.supply.length})` : ""}</dt><dd className="tabular-nums">{formatRupees(all.supplyPaise)}</dd></div>
        {all.otherPaise !== 0 ? <div className={line}><dt className="text-muted">{k("otherWord")}</dt><dd className="tabular-nums">{rs(all.otherPaise)}</dd></div> : null}
        <div className={line}><dt className="text-muted">{k("received2")}{all.payments.length > 0 ? ` (${all.payments.length})` : ""}</dt><dd className="tabular-nums text-emerald-400">− {formatRupees(all.receivedPaise)}</dd></div>
        <div className={`${line} text-base font-semibold`}><dt>{k(all.closingPaise < 0 ? "advanceWith" : all.closingPaise === 0 ? "settled" : "toGet")}</dt><dd className="tabular-nums">{formatRupees(Math.abs(all.closingPaise))}</dd></div>
      </dl>
      {loose.sales.length > 0 ? <div className={warn}><TriangleAlert aria-hidden="true" className="size-4 shrink-0 text-warning" /><span className="min-w-0 flex-1 basis-60">{t(`${formatRupees(sum(loose.sales))} from them is written as Money in, so it is not cut from the balance.`, `Inka ${formatRupees(sum(loose.sales))} "Paisa aaya" mein likha hai, isliye baaki se nahi kata.`, `इनका ${formatRupees(sum(loose.sales))} "पैसा आया" में लिखा है, इसलिए बाकी से नहीं कटा।`)}</span><button type="button" onClick={() => show("sales")} className={small}>{t("Cut it from the balance", "Baaki se kaato", "बाकी से काटें")}</button></div> : null}
      {loose.bills.length > 0 ? <div className={warn}><TriangleAlert aria-hidden="true" className="size-4 shrink-0 text-warning" /><span className="min-w-0 flex-1 basis-60">{t("Not added to the balance yet", "Baaki mein abhi nahi juda", "बाकी में अभी नहीं जुड़ा")}: {loose.bills.map((b) => `${b.number} (${formatRupees(lost(b))})`).join(", ")}</span><button type="button" onClick={() => show("bills")} className={small}>{t("Add to the balance", "Baaki mein jodo", "बाकी में जोड़ें")}</button></div> : null}
      {loose.trips.length > 0 ? <div className={warn}><span className="min-w-0 flex-1 basis-60">{t("Trips not billed yet, so not in this account", "In trips ka bill nahi bana, isliye hisaab mein nahi hain", "इन ट्रिप का बिल नहीं बना, इसलिए हिसाब में नहीं हैं")}: {loose.trips.map((x) => x.number).join(", ")} ({formatRupees(loose.trips.reduce((s, x) => s + (rupeesToPaise(x.freight) ?? 0), 0))})</span>{onBill ? <button type="button" onClick={onBill} className={small}>{k("makeBill")}</button> : null}</div> : null}
      {sheet === "paper" ? <Sheet title={`${t("Statement", "Hisaab", "हिसाब")}: ${person.name}`} onClose={close}><ActionForm onDone={close} label={k("print")} start={{ from: first, to: w.today }}
        fields={[{ k: "from", label: t("From", "Kab se", "कब से"), type: "date", max: w.today }, { k: "to", label: t("Up to", "Kab tak", "कब तक"), type: "date", max: w.today }]}
        below={() => t("Anything before the first date comes as the previous balance.", "Pehli tareekh se pehle ka sab \"pehle ka baaki\" mein aayega.", "पहली तारीख से पहले का सब \"पहले का बाकी\" में आएगा।")}
        onSave={async (v) => {
          const from = v.from ?? first; const to = v.to ?? w.today;
          if (from > to) return t("The first date is after the last.", "Pehli tareekh baad ki hai.", "पहली तारीख बाद की है।");
          w.print(accountHtml(customerAccount(book, from, to), paperOf(w.lang, business, { kind: "statement", withAccount: true, customer: { name: person.name, phone: person.phone }, vehicleName: (id) => w.vehicles.find((x) => x.id === id)?.number ?? id })));
          return null;
        }} /></Sheet> : null}
      {sheet === "sales" ? <Sheet title={person.name} onClose={close}><Confirm text={t(`${formatRupees(sum(loose.sales))} becomes their payment. Cash and bank do not change; it only comes off their balance and out of your sales.`, `${formatRupees(sum(loose.sales))} inka payment ban jayega. Cash aur bank nahi badlega, sirf inke baaki se katega aur bikri se hatega.`, `${formatRupees(sum(loose.sales))} इनका भुगतान बन जाएगा। नकद और बैंक नहीं बदलेगा, सिर्फ़ इनके बाकी से कटेगा और बिक्री से हटेगा।`)} label={t("Cut it from the balance", "Baaki se kaato", "बाकी से काटें")} onDone={close}
        onYes={async () => { const now = new Date().toISOString(); return (await w.push(loose.sales.flatMap((e) => asPayment(e, person.id, { id: crypto.randomUUID(), now, today: w.today })))) ? null : k("failed"); }} /></Sheet> : null}
      {sheet === "bills" ? <Sheet title={person.name} onClose={close}><Confirm text={`${loose.bills.map((b) => b.number).join(", ")}: ${formatRupees(loose.bills.reduce((s, b) => s + lost(b), 0))}`} label={t("Add to the balance", "Baaki mein jodo", "बाकी में जोड़ें")} onDone={close}
        onYes={async () => { for (const b of loose.bills) if (!(await w.add({ type: "lend", amount: lost(b), borrowLendId: person.id, note: `Supply bill ${b.number}`, tags: ["book:shop", `cust:${person.id}`, `sbill:${b.id}`] }, b.date || w.today))) return k("failed"); return null; }} /></Sheet> : null}
    </Panel>
  );
}
