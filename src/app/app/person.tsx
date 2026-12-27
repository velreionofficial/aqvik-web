"use client";

/** One customer, supplier or friend, opened from any list (S110): the due, every entry with them, trips, bills and a hisaab to print. */
import { useState, type ReactNode } from "react";
import { ArrowLeft, FileText, MessageCircle, Phone, Printer } from "lucide-react";

import { categoryLabel, categoryName } from "@/lib/app/categories";
import { billTotalPaise, type Business } from "@/lib/app/billPrint";
import { whatsappUrl, type OEntry, type OParty } from "@/lib/app/overview";
import { hisaabHtml, partyHistory } from "@/lib/app/party";
import { bookHtml } from "@/lib/app/books";
import { staffRows } from "@/lib/app/staffTags";
import { formatRupees } from "@/lib/app/profiles";
import { dayOf } from "@/lib/app/report";
import type { SafeBill } from "@/lib/app/safe";
import { dayWord, remindText, typeWord, word, type Lang, type WordKey } from "@/lib/app/words";
import type { EntryStart } from "./entry";
import { EntryList, primary, TripList, type TripRow } from "./details";
import { EntryRow, Panel } from "./home";

export interface PersonProps {
  lang: Lang; person: OParty; entries: OEntry[]; trips: TripRow[]; bills: SafeBill[]; business: Business; businessName: string; partial: boolean;
  onBack: () => void; onEntry: (s: EntryStart) => void; onBill: (() => void) | null; onPrint: (html: string) => void; billPage: (b: SafeBill) => string;
  /** Correcting the person's own details, a bill's own buttons, and a staff member's pay. */
  edit: ReactNode; billActions: (b: SafeBill) => ReactNode; staff: ReactNode; isStaff: boolean; /** What a staff member is: work, truck, pay. */ facts: ReactNode; /** A customer's hisaab: supply, payments, what is left, and its paper. */ account: ReactNode;
}
const button = "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-hairline-strong px-4 text-sm hover:bg-white/5";

export function PersonPage(p: PersonProps) {
  const { lang, person } = p;
  const w = (k: WordKey) => word(lang, k);
  const net = person.netPaise ?? 0;
  const h = partyHistory(person.id, p.entries, net);
  const trips = p.trips.slice().sort((a, b) => b.date.localeCompare(a.date));
  const bills = p.bills.slice().reverse();
  const [show, setShow] = useState(50);
  const detail = (e: OEntry) => { const c = categoryName(e.categoryId); return e.note || (c ? categoryLabel(c, lang === "hi") : ""); };
  const print = () => p.onPrint(hisaabHtml({
    person: person.name, phone: person.phone, business: p.businessName, address: p.business.address, netPaise: net, older: h.olderPaise,
    words: { title: w("hisaab"), date: w("date"), detail: w("detail"), gave: w("lent"), got: w("back"), due: w("dueAfter"), older: w("older"), print: w("print") },
    rows: h.rows.filter((r) => r.change !== 0).reverse().map((r) => ({ day: dayWord(lang, dayOf(r.entry.occurredAt)), detail: [typeWord(lang, r.entry.type), detail(r.entry)].filter(Boolean).join(" · "), change: r.change, after: r.after })),
  }));
  // A staff member's page has their pay and what they spent too, not only the advance.
  const own = p.isStaff ? staffRows(p.entries, person.id) : [];
  const printStaff = () => p.onPrint(bookHtml({ title: person.name, business: p.businessName, address: p.business.address, period: person.phone ?? "", head: [w("date"), w("detail"), w("in"), w("out")], right: [2, 3], print: w("print"),
    rows: own.slice().reverse().map((e) => { const back = e.type === "income" || e.type === "lend_repayment"; return { cells: [dayWord(lang, dayOf(e.occurredAt)), [typeWord(lang, e.type), detail(e)].filter(Boolean).join(" · "), back ? formatRupees(e.amount) : "", back ? "" : formatRupees(e.amount)] }; }) }));
  const signed = (v: number) => `${v < 0 ? "−" : ""}${formatRupees(Math.abs(v))}`;

  return (
    <div className="grid gap-4 lg:gap-5">
      <div className="flex items-center gap-2">
        <button type="button" onClick={p.onBack} aria-label={w("goBack")} className="-ml-2 grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-white/5 hover:text-foreground"><ArrowLeft aria-hidden="true" className="size-5" /></button>
        <div className="min-w-0"><h1 className="text-xl font-semibold [overflow-wrap:anywhere] sm:text-2xl">{person.name}</h1>
          <p className="text-sm text-muted">{[person.phone, person.partyType === "supplier" ? w("supplier") : ""].filter(Boolean).join(" · ")}</p></div>
      </div>

      <Panel>
        <div className="flex flex-wrap items-end justify-between gap-4">
          {p.facts ?? <div><p className="text-sm text-muted">{w(net > 0 ? "toGet" : net < 0 ? (p.account ? "advanceWith" : "toGive") : "settled")}</p><p className="mt-1 text-3xl font-semibold tabular-nums">{formatRupees(Math.abs(net))}</p>
            {p.account ? null : <p className="mt-2 text-sm text-muted">{w("lent")} <span className="tabular-nums text-foreground">{formatRupees(h.gavePaise)}</span>, {w("back")} <span className="tabular-nums text-foreground">{formatRupees(h.gotPaise)}</span></p>}</div>}
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
            {person.partyType === "supplier" ? <button type="button" onClick={() => p.onEntry({ kind: "owed", partyId: person.id })} className={button}>{w("owed")}</button> : null}
            {net < 0 ? <button type="button" onClick={() => p.onEntry({ kind: "paid", partyId: person.id })} className={primary}>{w("paid")}</button> : null}
            {person.partyType !== "supplier" && !p.isStaff ? <button type="button" onClick={() => p.onEntry({ kind: "lent", partyId: person.id })} className={button}>{w("lent")}</button> : null}
            {(net > 0 || p.account) && !p.isStaff ? <button type="button" onClick={() => p.onEntry({ kind: "back", partyId: person.id })} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-medium text-black hover:bg-primary-soft">{w(p.account ? "received2" : "received")}</button> : null}
            {p.onBill ? <button type="button" onClick={p.onBill} className={button}><FileText aria-hidden="true" className="size-4 text-muted" />{w("makeBill")}</button> : null}
            {net > 0 ? <a href={whatsappUrl(person.phone, remindText(lang, person.name, formatRupees(net), p.businessName))} target="_blank" rel="noopener noreferrer" className={button}><MessageCircle aria-hidden="true" className="size-4 text-emerald-400" />{w("remind")}</a> : null}
            {person.phone ? <a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} className={button}><Phone aria-hidden="true" className="size-4 text-muted" />{w("call")}</a> : null}
            {p.account ? null : <button type="button" onClick={p.isStaff ? printStaff : print} className={button}><Printer aria-hidden="true" className="size-4 text-muted" />{w("hisaab")}</button>}
            {p.edit}
          </div>
        </div>
      </Panel>

      {p.account}
      {p.staff}

      <div className={`grid items-start gap-4 lg:gap-5 ${trips.length + bills.length > 0 ? "lg:grid-cols-2" : ""}`}>
        {p.isStaff ? <EntryList lang={lang} entries={own} /> : <Panel title={w("allEntries")}>
          {h.rows.length === 0 && h.olderPaise === 0 ? <p className="py-3 text-sm text-muted">{w("noPersonEntry")}</p> : (
            <ul>
              {h.rows.slice(0, show).map(({ entry: e, after }) => <EntryRow key={e.id} e={e} lang={lang} owner={person.id} right={<span className="block text-xs font-normal text-muted">{w("dueAfter")} {signed(after)}</span>} />)}
              {h.rows.length > show ? <li><button type="button" onClick={() => setShow(show + 100)} className={`${button} mt-2 w-full`}>{w("more")} ({h.rows.length - show})</button></li>
                : h.olderPaise !== 0 ? <li className="flex justify-between gap-3 border-t border-hairline py-2.5 text-sm text-muted first:border-0"><span>{w("older")}</span><span className="tabular-nums">{signed(h.olderPaise)}</span></li> : null}
            </ul>
          )}
        </Panel>}
        {trips.length + bills.length > 0 ? (
          <div className="grid min-w-0 gap-4 lg:gap-5">
            {bills.length > 0 ? <Panel title={`${w("supplyBills")} (${bills.length})`}><ul>{bills.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 border-t border-hairline py-2.5 text-sm first:border-0"><div className="min-w-0 flex-1"><p className={b.status === "cancelled" ? "text-muted line-through" : ""}>{b.number}</p><p className="text-xs text-muted">{dayWord(lang, b.date ?? "")}</p></div>
                <span className="tabular-nums">{formatRupees(billTotalPaise(b))}</span><button type="button" onClick={() => p.onPrint(p.billPage(b))} className="min-h-10 rounded-lg border border-hairline-strong px-3 text-xs hover:bg-white/5">{w("print")}</button>{p.billActions(b)}</li>
            ))}</ul></Panel> : null}
            {trips.length > 0 ? <Panel title={`${w("trips")} (${trips.length})`}><TripList lang={lang} trips={trips.slice(0, 100)} /></Panel> : null}
          </div>
        ) : null}
      </div>
      {p.partial ? <p className="text-xs text-muted">{w("partial")}</p> : null}
    </div>
  );
}
