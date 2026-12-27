"use client";

/** The account books (S110): profit and loss, day book, cash and bank book, udhaar list, what the business has and owes, GST. */
import { useState, type ReactNode } from "react";
import { Download, Printer } from "lucide-react";

import { accountBook, bookHtml, csv, periodDays, profitLoss, within, type BookEntry, type Line, type Period } from "@/lib/app/books";
import { categoryLabel, categoryName } from "@/lib/app/categories";
import { duesOf, type OParty } from "@/lib/app/overview";
import { formatRupees } from "@/lib/app/profiles";
import { dayOf } from "@/lib/app/report";
import { dayWord, typeWord, word, type Lang, type WordKey } from "@/lib/app/words";
import { button, EntryList, Figures, signed } from "./details";
import { field } from "./entry";
import { Heading, Open, Panel } from "./home";

type AccountRow = { id: string; name: string; currentBalance: number };
type Book = "pl" | "dayBook" | "cashBook" | "dues" | "standing" | "gst";
export interface ReportsProps { lang: Lang; title: string; business: boolean; businessName: string; address?: string; entries: BookEntry[]; accounts: AccountRow[]; parties: OParty[]; today: string; partial: boolean; standing: ReactNode; gst: ReactNode; onPrint: (html: string) => void; person: (id: string) => string }

function save(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = `${name}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
const chip = (on: boolean) => `min-h-10 whitespace-nowrap rounded-xl border px-3 text-sm ${on ? "border-primary bg-primary/10 text-foreground" : "border-hairline-strong text-muted hover:text-foreground"}`;

/** An account's book as rows to print, oldest first. */
export function accountRows(account: AccountRow, entries: readonly BookEntry[], from = "", to = "9999") {
  const b = accountBook(account.id, entries, Math.round(Number(account.currentBalance) || 0));
  const inside = b.rows.filter((r) => { const d = dayOf(r.entry.occurredAt); return d >= from && d <= to; });
  const last = inside[inside.length - 1];
  const before = b.rows.find((r) => dayOf(r.entry.occurredAt) < from);
  return { rows: inside.slice().reverse(), all: inside, opening: last ? last.after - last.change : before ? before.after : b.openingPaise, closing: inside[0]?.after ?? (before ? before.after : b.openingPaise) };
}

export function ReportsPage(p: ReportsProps) {
  const { lang, today } = p;
  const w = (k: WordKey) => word(lang, k);
  const [book, setBook] = useState<Book>("pl");
  const [period, setPeriod] = useState<Period | "custom">("month");
  const [custom, setCustom] = useState(periodDays("month", today));
  const [accountId, setAccountId] = useState(p.accounts[0]?.id ?? "");
  const days = period === "custom" ? custom : periodDays(period, today);
  const list = within(p.entries, days.from, days.to);
  const span = `${dayWord(lang, days.from)} - ${dayWord(lang, days.to)}`;
  const label = (n: string | null) => (n ? categoryLabel(n, lang === "hi") : w("other"));
  const detail = (e: BookEntry) => [e.borrowLendId ? p.person(e.borrowLendId) : "", categoryName(e.categoryId) ? label(categoryName(e.categoryId)) : "", e.note ?? ""].filter(Boolean).join(" · ");
  const accountName = (id?: string | null) => p.accounts.find((a) => a.id === id)?.name ?? "";
  const pl = profitLoss(list);
  const profitWord = p.business ? w(pl.profitPaise < 0 ? "loss" : "profit") : w("leftOver");
  const account = p.accounts.find((a) => a.id === accountId);
  const get = duesOf(p.parties, "toGet"); const give = duesOf(p.parties, "toGive");
  const comes = (e: BookEntry) => e.type === "income" || e.type === "lend_repayment" || e.type === "borrow";
  const rs = (v: number) => v / 100;

  function table(): { head: string[]; right: number[]; rows: Array<{ cells: string[]; bold?: boolean }>; sheet: Array<Array<string | number>> } {
    if (book === "pl") {
      const part = (title: string, lines: Line[], total: number) => [{ cells: [title, formatRupees(total)], bold: true }, ...lines.map((l) => ({ cells: [label(l.name), formatRupees(l.paise)] }))];
      return {
        head: [w("detail"), w("amount")], right: [1],
        rows: [...part(w("in"), pl.income, pl.incomePaise), ...part(w("out"), pl.expense, pl.expensePaise), { cells: [profitWord, signed(pl.profitPaise)], bold: true }, ...(pl.soldOnCreditPaise ? [{ cells: [w("soldUdhaar"), formatRupees(pl.soldOnCreditPaise)] }] : []), ...(pl.boughtOnCreditPaise ? [{ cells: [w("boughtUdhaar"), formatRupees(pl.boughtOnCreditPaise)] }] : [])],
        sheet: [[w("detail"), w("amount")], [w("in"), rs(pl.incomePaise)], ...pl.income.map((l) => [label(l.name), rs(l.paise)]), [w("out"), rs(pl.expensePaise)], ...pl.expense.map((l) => [label(l.name), rs(l.paise)]), [profitWord, rs(pl.profitPaise)], [w("soldUdhaar"), rs(pl.soldOnCreditPaise)], [w("boughtUdhaar"), rs(pl.boughtOnCreditPaise)]],
      };
    }
    if (book === "dues") {
      return { head: [w("person"), w("phone").replace(/ \(.*/, ""), w("toGet"), w("toGive")], right: [2, 3],
        rows: [...get.people.map((x) => ({ cells: [x.name, x.phone ?? "", formatRupees(x.duePaise), ""] })), ...give.people.map((x) => ({ cells: [x.name, x.phone ?? "", "", formatRupees(x.duePaise)] })), { cells: [w("total"), "", formatRupees(get.totalPaise), formatRupees(give.totalPaise)], bold: true }],
        sheet: [[w("person"), w("phone"), w("toGet"), w("toGive")], ...get.people.map((x) => [x.name, x.phone ?? "", rs(x.duePaise), ""]), ...give.people.map((x) => [x.name, x.phone ?? "", "", rs(x.duePaise)])] };
    }
    if (book === "cashBook" && account) {
      const b = accountRows(account, p.entries, days.from, days.to);
      const head = [w("date"), w("detail"), w("in"), w("out"), w("balance")];
      return { head, right: [2, 3, 4],
        rows: [{ cells: ["", w("opening"), "", "", signed(b.opening)] }, ...b.rows.map((r) => ({ cells: [dayWord(lang, dayOf(r.entry.occurredAt)), [typeWord(lang, r.entry.type), detail(r.entry)].filter(Boolean).join(" · "), r.change > 0 ? formatRupees(r.change) : "", r.change < 0 ? formatRupees(-r.change) : "", signed(r.after)] })), { cells: ["", w("balance"), "", "", signed(b.closing)], bold: true }],
        sheet: [head, ["", w("opening"), "", "", rs(b.opening)], ...b.rows.map((r) => [dayOf(r.entry.occurredAt), [typeWord(lang, r.entry.type), detail(r.entry)].filter(Boolean).join(" · "), r.change > 0 ? rs(r.change) : "", r.change < 0 ? rs(-r.change) : "", rs(r.after)])] };
    }
    const head = [w("date"), w("type"), w("detail"), w("account"), w("in"), w("out"), w("onUdhaar")];
    const rows = list.slice().reverse().map((e) => { const credit = !e.accountId; const inn = !credit && comes(e); const out = !credit && !inn && e.type !== "transfer"; return { e, inn, out, credit }; });
    return { head, right: [4, 5, 6],
      rows: rows.map(({ e, inn, out, credit }) => ({ cells: [dayWord(lang, dayOf(e.occurredAt)), typeWord(lang, e.type), detail(e), accountName(e.accountId), inn ? formatRupees(e.amount) : "", out ? formatRupees(e.amount) : "", credit ? formatRupees(e.amount) : ""] })),
      sheet: [head, ...rows.map(({ e, inn, out, credit }) => [dayOf(e.occurredAt), typeWord(lang, e.type), detail(e), accountName(e.accountId), inn ? rs(e.amount) : "", out ? rs(e.amount) : "", credit ? rs(e.amount) : ""])] };
  }
  const name = book === "pl" && !p.business ? w("personalPl") : book === "cashBook" && account ? `${w("cashBook")}: ${account.name}` : w(book);
  const print = () => { const t = table(); p.onPrint(bookHtml({ title: name, business: p.businessName, address: p.address, period: book === "dues" ? dayWord(lang, today) : span, print: w("print"), head: t.head, right: t.right, rows: t.rows })); };
  const books: Book[] = p.business ? ["pl", "dayBook", "cashBook", "dues", "standing", "gst"] : ["pl", "dayBook", "cashBook", "dues"];
  const timed = book === "pl" || book === "dayBook" || book === "cashBook";
  const lines = (title: string, rows: Line[], total: number) => (
    <Panel title={title} action={<b className="font-semibold tabular-nums">{formatRupees(total)}</b>}>{rows.length === 0 ? <p className="py-2 text-sm text-muted">{w("noneYet")}</p> : <ul>{rows.map((l) => <li key={l.name ?? ""} className="flex justify-between gap-3 border-t border-hairline py-2.5 text-sm"><span className="min-w-0">{label(l.name)}</span><span className="shrink-0 tabular-nums">{formatRupees(l.paise)}</span></li>)}</ul>}</Panel>
  );
  const dueList = (title: string, d: typeof get) => (
    <Panel title={title} action={<b className="font-semibold tabular-nums">{formatRupees(d.totalPaise)}</b>}>{d.people.length === 0 ? <p className="py-2 text-sm text-muted">{w("noneYet")}</p> : <ul>{d.people.map((x) => <li key={x.id} className="flex min-h-11 items-center justify-between gap-3 border-t border-hairline text-sm"><span className="min-w-0 [overflow-wrap:anywhere]"><Open kind="person" id={x.id}>{x.name}</Open></span><span className="shrink-0 tabular-nums">{formatRupees(x.duePaise)}</span></li>)}</ul>}</Panel>
  );
  const cash = account ? accountRows(account, p.entries, days.from, days.to) : null;

  return (
    <div className="grid gap-4 lg:gap-5">
      <Heading title={p.title} action={book === "standing" || book === "gst" ? null : <div className="flex gap-2"><button type="button" onClick={print} className={button}><Printer aria-hidden="true" className="size-4 text-muted" />{w("print")}</button><button type="button" onClick={() => save(`AQVIK ${book} ${days.from} ${days.to}`, csv(table().sheet))} aria-label={w("excel")} className={button}><Download aria-hidden="true" className="size-4 text-muted" /><span className="hidden sm:inline">{w("excel")}</span></button></div>} />
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">{books.map((k) => <button key={k} type="button" aria-pressed={book === k} onClick={() => setBook(k)} className={chip(book === k)}>{k === "pl" && !p.business ? w("personalPl") : w(k)}</button>)}</div>
      {timed ? (
        <div className="flex flex-wrap items-center gap-2">
          {([["month", "thisMonth"], ["last", "lastMonth"], ["year", "thisYear"], ["custom", "custom"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={period === k} onClick={() => setPeriod(k)} className={chip(period === k)}>{w(l)}</button>)}
          {period === "custom" ? <div className="grid w-full grid-cols-2 gap-2 sm:w-80">{(["from", "to"] as const).map((k) => <label key={k} className="grid gap-1.5 text-sm text-muted">{w(k)}<input type="date" value={custom[k]} max={today} onChange={(e) => { if (e.target.value) setCustom({ ...custom, [k]: e.target.value }); }} className={field} /></label>)}</div> : <p className="w-full text-sm text-muted sm:ml-2 sm:w-auto">{span}</p>}
        </div>
      ) : null}

      {book === "pl" ? <>
        <Figures list={[[w("in"), formatRupees(pl.incomePaise)], [w("out"), formatRupees(pl.expensePaise)], [profitWord, formatRupees(Math.abs(pl.profitPaise)), pl.profitPaise < 0 ? "bad" : pl.profitPaise > 0 ? "good" : undefined], [w("onUdhaar"), formatRupees(pl.soldOnCreditPaise), pl.soldOnCreditPaise > 0 ? "warn" : undefined]]} />
        <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5">{lines(w("in"), pl.income, pl.incomePaise)}{lines(w("out"), pl.expense, pl.expensePaise)}</div>
        {pl.soldOnCreditPaise + pl.boughtOnCreditPaise > 0 ? <p className="text-sm text-muted">{[pl.soldOnCreditPaise ? `${w("soldUdhaar")}: ${formatRupees(pl.soldOnCreditPaise)}` : "", pl.boughtOnCreditPaise ? `${w("boughtUdhaar")}: ${formatRupees(pl.boughtOnCreditPaise)}` : ""].filter(Boolean).join(". ")}</p> : null}
      </> : null}
      {book === "dayBook" ? <EntryList key={`${days.from}${days.to}`} lang={lang} title={`${w("dayBook")} (${list.length})`} entries={list} /> : null}
      {book === "cashBook" ? (cash && account ? <>
        <select value={accountId} onChange={(e) => setAccountId(e.target.value)} aria-label={w("account")} className={`${field} sm:max-w-xs`}>{p.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <Figures list={[[w("opening"), signed(cash.opening)], [w("in"), formatRupees(cash.all.reduce((s, r) => s + Math.max(0, r.change), 0))], [w("out"), formatRupees(cash.all.reduce((s, r) => s + Math.max(0, -r.change), 0))], [w("balance"), signed(cash.closing)]]} />
        <EntryList key={`${accountId}${days.from}${days.to}`} lang={lang} entries={cash.all.map((r) => r.entry)} right={(_e, i) => <span className="block text-xs font-normal text-muted">{w("balance")} {signed(cash.all[i]?.after ?? 0)}</span>} />
      </> : <Panel><p className="py-3 text-sm text-muted">{w("noAccounts")}</p></Panel>) : null}
      {book === "dues" ? <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5">{dueList(w("toGet"), get)}{dueList(w("toGive"), give)}</div> : null}
      {book === "standing" ? p.standing : null}
      {book === "gst" ? p.gst : null}
      {p.partial && timed ? <p className="text-xs text-muted">{w("partial")}</p> : null}
    </div>
  );
}
