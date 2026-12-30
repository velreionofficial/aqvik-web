"use client";

/** The signed-in website's first page, Entries and People (S109). The figures come from lib/app/overview. */
import { atHand, savedIn } from "@/lib/app/saved";
import { createContext, useContext, useState, type ReactNode } from "react";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, CircleAlert, CircleCheck, ChevronDown, ChevronRight, Info, MessageCircle, Plus, Search, TriangleAlert, type LucideIcon, Camera } from "lucide-react";

import { categoryLabel, categoryName } from "@/lib/app/categories";
import { tagsOf, tagValue } from "@/lib/app/books";
import { readQty } from "@/lib/app/tripFix";
import { canEdit } from "@/lib/app/writes";
import { bars, changePercent, dayFlow, duesOf, needsOf, spending, whatsappUrl, type Bar, type Need, type OEntry, type OParty } from "@/lib/app/overview";
import { formatRupees, isBusiness, profileName, type Profile } from "@/lib/app/profiles";
import { dayOf, lastMonths, monthTrend } from "@/lib/app/report";
import { spokenOverview } from "@/lib/app/spoken";
import type { Tab } from "@/lib/app/tabs";
import { rentNote, changeWord, dayWord, monthWord, needWord, people, remindText, typeWord, word, type Lang, type WordKey } from "@/lib/app/words";
import { EntryForm, field, type EntrySource, type EntryStart } from "./entry";
import { ListenButton } from "./listen";

// Checked with the palette validator on the card's own background: apart for colour-blind readers too.
const IN = "#199e70";
const OUT = "#d95926";
const whole = (paise: number) => formatRupees(Math.round(paise / 100) * 100).replace(/\.00$/, "");
/** ₹1.2L on an axis; the full figure is in the tooltip and the table. */
const short = (paise: number) => { const r = paise / 100; const f = (n: number, u: string) => `₹${Number(n.toFixed(1))}${u}`; return r >= 1e7 ? f(r / 1e7, "Cr") : r >= 1e5 ? f(r / 1e5, "L") : r >= 1000 ? f(r / 1000, "K") : `₹${Math.round(r)}`; };

export function Panel({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-hairline bg-surface p-4 sm:p-5 ${className}`}>
      {title ? <div className="mb-3 flex min-h-8 items-center justify-between gap-3"><h2 className="font-medium">{title}</h2>{action}</div> : null}
      {children}
    </section>
  );
}
const Empty = ({ children }: { children: ReactNode }) => <p className="py-3 text-sm text-muted">{children}</p>;
const link = "inline-flex min-h-8 items-center gap-1 text-sm text-primary hover:underline";

/* ---- the chart ---- */
function niceTop(max: number): number {
  if (max <= 0) return 0;
  const step = 10 ** Math.floor(Math.log10(max));
  return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((m) => m * step >= max) ?? 10) * step;
}
function FlowChart({ data, lang, label }: { data: Bar[]; lang: Lang; label: (b: Bar) => string }) {
  const [on, setOn] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const w = (k: WordKey) => word(lang, k);
  const top = niceTop(Math.max(0, ...data.map((d) => Math.max(d.inPaise, d.outPaise))));
  const height = (p: number) => (top > 0 && p > 0 ? `max(3px, ${(p / top) * 100}%)` : "0");
  const pick = on === null ? null : data[on];
  const legend = (
    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      {([["in", IN], ["out", OUT]] as const).map(([k, c]) => <span key={k} className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ background: c }} />{w(k)}</span>)}
      <button type="button" onClick={() => setTable(!table)} className={`${link} ml-auto !text-xs`}>{w(table ? "chart" : "table")}</button>
    </div>
  );
  if (table) return (
    <>{legend}<div className="max-h-64 overflow-y-auto"><table className="w-full text-sm tabular-nums"><tbody>
      {data.slice().reverse().map((d) => <tr key={d.key} className="border-t border-hairline"><td className="py-2">{label(d)}</td><td className="text-right">{formatRupees(d.inPaise)}</td><td className="text-right text-muted">{formatRupees(d.outPaise)}</td></tr>)}
    </tbody></table></div></>
  );
  return (
    <>
      {legend}
      <div className="flex gap-2">
        <div className="flex h-52 w-11 flex-col justify-between text-right text-[11px] leading-none tabular-nums text-muted-dim">{top > 0 ? <><span>{short(top)}</span><span>{short(top / 2)}</span><span>₹0</span></> : null}</div>
        <div className="relative min-w-0 flex-1" onMouseLeave={() => setOn(null)}>
          <div className="relative h-52">
            {[0, 50, 100].map((y) => <span key={y} aria-hidden="true" className="absolute inset-x-0 h-px bg-white/[0.07]" style={{ top: `${y}%` }} />)}
            <div className="absolute inset-0 flex">
              {data.map((d, i) => (
                <button key={d.key} type="button" onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={() => setOn(i)}
                  aria-label={`${label(d)}: ${w("in")} ${formatRupees(d.inPaise)}, ${w("out")} ${formatRupees(d.outPaise)}`}
                  className={`flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 rounded-t-md outline-none ${on === i ? "bg-white/[0.05]" : ""}`}>
                  <span className="block w-[34%] max-w-5 rounded-t" style={{ height: height(d.inPaise), background: IN }} />
                  <span className="block w-[34%] max-w-5 rounded-t" style={{ height: height(d.outPaise), background: OUT }} />
                </button>
              ))}
            </div>
            {top === 0 ? <p className="absolute inset-0 grid place-items-center px-4 text-center text-sm text-muted">{w("noEntries")}</p> : null}
            {pick && on !== null ? (
              <div role="status" className="pointer-events-none absolute top-0 z-10 w-44 rounded-xl border border-hairline-strong bg-surface-raised p-3 text-xs shadow-lg"
                style={on < data.length / 2 ? { left: `${((on + 1) / data.length) * 100}%` } : { right: `${((data.length - on) / data.length) * 100}%` }}>
                <p className="mb-1.5 text-muted">{label(pick)}</p>
                {([["in", IN, pick.inPaise], ["out", OUT, pick.outPaise]] as const).map(([k, c, v]) => <p key={k} className="flex items-center gap-1.5 leading-5"><span aria-hidden="true" className="h-2.5 w-1 rounded" style={{ background: c }} /><span className="text-muted">{w(k)}</span><span className="ml-auto font-medium tabular-nums">{formatRupees(v)}</span></p>)}
              </div>
            ) : null}
          </div>
          <div aria-hidden="true" className="mt-2 flex text-[11px] leading-none text-muted-dim">{data.map((d) => <span key={d.key} className="min-w-0 flex-1 text-center">{d.label}</span>)}</div>
        </div>
      </div>
    </>
  );
}

/* ---- one entry as a row ---- */
const comesIn = (type: string) => type === "income" || type === "lend_repayment" || type === "borrow";
/** What a row needs to name its account, truck and trip, and to open them. Given once, by the dashboard. */
export type DetailKind = "person" | "vehicle" | "trip" | "account" | "crop" | "booking" | "site" | "job";
export interface Look { account: (id: string) => string; vehicle: (id: string) => string; trip: (id: string) => string; person: (id: string) => string; open: (kind: DetailKind, id: string) => void; remove: (e: OEntry) => Promise<boolean>;
  /** What can be done to one entry besides deleting it. */
  edit: (e: OEntry) => ReactNode; /** How many photos an entry has, and the strip that shows them. */ photoCount: (id: string) => number; photos: (id: string) => ReactNode }
export const LookContext = createContext<Look | null>(null);

/** A name that opens its own page. */
export function Open({ kind, id, children }: { kind: DetailKind; id: string; children: ReactNode }) {
  const look = useContext(LookContext);
  if (!look || !id || (kind === "person" && !look.person(id))) return <>{children}</>;
  return <button type="button" onClick={() => look.open(kind, id)} className="min-h-9 text-left text-primary underline-offset-4 hover:underline">{children}</button>;
}

/** One entry; pressed, it opens to everything written on it. */
export function EntryRow({ e, lang, names, right, owner }: { e: OEntry & { counterAccountId?: string | null }; lang: Lang; names?: ReadonlyMap<string, string>; right?: ReactNode; /** On this person's own page: their name is not repeated on every line. */ owner?: string }) {
  const look = useContext(LookContext);
  const [open, setOpen] = useState(false); const [ask, setAsk] = useState(false); const [busy, setBusy] = useState(false); const [failed, setFailed] = useState(false);
  const w = (k: WordKey) => word(lang, k);
  const inside = comesIn(e.type);
  // Goods given on credit moved no money: no plus or minus.
  const neutral = e.type === "transfer" || ((e.type === "lend" || e.type === "borrow") && !e.accountId);
  const category = categoryName(e.categoryId);
  const forWhat = category ? categoryLabel(category, lang) : "";
  const who = e.borrowLendId || tagValue(e.tags, "cust:") || "";
  const whoName = (who && (names?.get(who) ?? look?.person(who))) || "";
  const bought = readQty(e.note); const said = rentNote(e.note, lang);
  const title = (bought && forWhat) || (e.borrowLendId && who !== owner && whoName) || (e.borrowLendId && who === owner ? typeWord(lang, e.type) : "") || said || forWhat || typeWord(lang, e.type);
  const under = [typeWord(lang, e.type), title !== forWhat ? forWhat : "", said && title !== said ? said : ""].filter((x) => x && x !== title).join(" · ");
  const vehicle = tagValue(e.tags, "veh:"); const trip = tagValue(e.tags, "trip:"); const crew = tagValue(e.tags, "staff:");
  const photoCount = look?.photoCount(e.id) ?? 0;
  const Icon = inside ? ArrowDownLeft : ArrowUpRight;
  const when = new Date(e.occurredAt);
  const facts: Array<[WordKey, ReactNode]> = [
    ["type", typeWord(lang, e.type)], ["date", `${dayWord(lang, dayOf(e.occurredAt))}, ${when.toLocaleTimeString(lang === "hi" ? "hi-IN" : "en-IN", { hour: "numeric", minute: "2-digit" })}`],
    ["forWhat", forWhat], ["person", whoName ? <Open kind="person" id={who}>{whoName}</Open> : ""],
    ["account", e.accountId && look?.account(e.accountId) ? <><Open kind="account" id={e.accountId}>{look.account(e.accountId)}</Open>{e.counterAccountId ? <> → {look.account(e.counterAccountId)}</> : null}</> : ""],
    ["vehicle", vehicle && look?.vehicle(vehicle) ? <Open kind="vehicle" id={vehicle}>{look.vehicle(vehicle)}</Open> : ""], ["driver", crew && look?.person(crew) ? <Open kind="person" id={crew}>{look.person(crew)}</Open> : ""], ["trip", trip && look?.trip(trip) ? <Open kind="trip" id={trip}>{look.trip(trip)}</Open> : ""], ["qty", bought?.qty ?? ""], ["rate", bought?.rate ?? ""], ["note", bought ? bought.rest : e.note ?? ""],
  ];
  async function remove() {
    if (!look) return;
    setBusy(true); setFailed(false);
    try { if (!(await look.remove(e))) setFailed(true); } catch { setFailed(true); } finally { setBusy(false); setAsk(false); }
  }
  const small = "min-h-10 rounded-lg border border-hairline-strong px-3 text-xs hover:bg-white/5 disabled:opacity-60";
  return (
    <li className="border-t border-hairline first:border-0">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-white/[0.02]">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.05]"><Icon className={`size-4 ${neutral ? "text-muted" : inside ? "text-emerald-400" : "text-orange-400"}`} /></span>
        <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-sm"><span className="truncate">{title}</span>{photoCount > 0 ? <Camera role="img" aria-label={`${w("photo")}: ${photoCount}`} className="size-3.5 shrink-0 text-muted-dim" /> : null}</span><span className="line-clamp-2 text-xs text-muted">{dayWord(lang, dayOf(e.occurredAt))}{under ? ` · ${under}` : ""}</span></span>
        <span className="shrink-0 text-right text-sm font-medium tabular-nums">{neutral ? "" : inside ? "+" : "−"}{formatRupees(e.amount)}{right}</span>
        <ChevronDown aria-hidden="true" className={`size-4 shrink-0 text-muted-dim transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div className="mb-3 rounded-xl bg-white/[0.03] p-3 text-sm sm:ml-12">
          <dl className="grid gap-x-6 gap-y-1.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex min-h-8 min-w-0 items-center gap-3"><dt className="w-24 shrink-0 text-muted">{w(k).replace(/ \(.*/, "").replace("?", "")}</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{v}</dd></div>)}</dl>
          {look ? <div className="mt-3">{look.photos(e.id)}</div> : null}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            
            {!look ? null : !canEdit(e) && !tagsOf(e.tags).some((x) => /^(gave|hire):/.test(x)) ? <p className="text-xs text-muted">{w("linked")}</p>
              : ask ? <><p className="w-full text-xs">{w("delSure")}</p><button type="button" disabled={busy} onClick={() => void remove()} className={`${small} !border-red-400/50 text-red-300`}>{w("delYes")}</button><button type="button" disabled={busy} onClick={() => setAsk(false)} className={small}>{w("no")}</button></>
                : <>{canEdit(e) ? look.edit(e) : null}<button type="button" onClick={() => setAsk(true)} className={`${small} text-muted`}>{w("del")}</button></>}
            {failed ? <p role="alert" className="text-xs text-red-400">{w("failed")}</p> : null}
          </div>
        </div>
      ) : null}
    </li>
  );
}

export interface HomeProps {
  lang: Lang; profile: Profile; today: string; entries: OEntry[]; parties: OParty[]; staffIds: ReadonlySet<string>; /** Staff the owner owes: salary, or their own money spent. */ owed: OParty[]; accounts: ReadonlyArray<{ driverId?: string; type?: string; id: string; name: string; currentBalance: number }>;
  file: (name: string) => unknown; partial: boolean; businessName: string; source: EntrySource; tabs: readonly Tab[]; onTab: (t: Tab) => void; /** Straight to that page's new form. */ onMake: (t: Tab) => void; onEntry: (s: EntryStart) => void; onPerson: (id: string) => void; onAccount: (id: string) => void; /** The first steps of a new business; null when they are done. */ setup: ReactNode;
}
/** The pages where something can be made on the website, as buttons on Home. */
const MAKE: ReadonlyArray<[Tab, WordKey]> = [["Counter", "newSale"], ["Trips", "newTrip"], ["Bills", "makeBill"], ["Job cards", "newJob"], ["Client work", "newWork"], ["Sites", "markHazri"], ["Attendance", "markHazri"]];

const TONE: Record<Need["tone"], [LucideIcon, string]> = { bad: [CircleAlert, "text-red-400"], warn: [TriangleAlert, "text-warning"], good: [CircleCheck, "text-emerald-400"], plain: [Info, "text-muted"] };

export function HomePage(p: HomeProps) {
  const [span, setSpan] = useState<"days" | "months">("days");
  const { lang } = p;
  const w = (k: WordKey) => word(lang, k);
  const month = p.today.slice(0, 7);
  const [before, now] = monthTrend(p.entries, lastMonths(p.today, 2));
  const left = (now?.inPaise ?? 0) - (now?.outPaise ?? 0);
  const leftBefore = (before?.inPaise ?? 0) - (before?.outPaise ?? 0);
  const change = left > 0 && leftBefore > 0 ? changePercent(left, leftBefore) : null;
  const pockets = p.accounts.filter((a) => a.driverId).reduce((s, a) => s + (Number(a.currentBalance) || 0), 0);
  const saved = savedIn(p.accounts).reduce((s, a) => s + (Number(a.currentBalance) || 0), 0);
  const balance = atHand(p.accounts).filter((a) => !a.driverId).reduce((s, a) => s + (Number(a.currentBalance) || 0), 0);
  // An advance to a driver is not a customer's udhaar: the app leaves staff out, so this does.
  const outside = p.parties.filter((x) => !p.staffIds.has(x.id));
  const get = duesOf(outside, "toGet"); const give = duesOf([...outside, ...p.owed], "toGive");
  const day = dayFlow(p.entries, p.today);
  const needs = needsOf(p.profile.packId, p.file, p.entries, Object.fromEntries(p.parties.map((x) => [x.id, x.netPaise ?? 0])), p.today, p.partial ? p.entries.reduce((d, e) => { const x = dayOf(e.occurredAt); return x && x < d ? x : d; }, p.today) : "")
    // S120: the first business keeps its files with Personal, so its staff salary turned up on the Personal page. Only what has a page here is shown.
    .filter((n) => p.tabs.some((t) => t === n.tab));
  const spent = spending(p.entries, month); const spentAll = spent.reduce((s, x) => s + x.paise, 0);
  const names = new Map(p.parties.map((x) => [x.id, x.name]));
  const data = bars(p.entries, p.today, span, (m) => monthWord(lang, m));
  const makes = MAKE.filter(([t]) => p.tabs.includes(t) && !(t === "Attendance" && p.tabs.includes("Sites")));
  const signed = (v: number) => `${v < 0 ? "−" : ""}${whole(Math.abs(v))}`;
  const tile = "min-w-0 rounded-2xl border border-hairline bg-surface p-4 text-left";

  const tiles: Array<[string, string, string, Tab]> = [
    [w("cash"), signed(balance), saved > 0 ? `+ ${whole(saved)} ${lang === "hi" ? "एफ़डी / आरडी में" : lang === "hn" ? "FD / RD me" : "in FD / RD"}` : pockets !== 0 ? `${signed(pockets)} ${w("withDrivers")}` : `${p.accounts.length} ${p.accounts.length === 1 ? w("account").toLowerCase() : w("accounts").toLowerCase()}`, "Accounts"],
    [w(left < 0 ? "over" : "left"), whole(Math.abs(left)), change !== null ? changeWord(lang, change) : `${w("in")} ${whole(now?.inPaise ?? 0)}`, "Report"],
    [w("toGet"), whole(get.totalPaise), get.people.length ? people(lang, get.people.length) : w("nobody"), "Customers"],
    [w("toGive"), whole(give.totalPaise), give.people.length ? people(lang, give.people.length) : w("nobodyGive"), give.people.length > 0 && give.people.every((x) => x.partyType === "staff") && p.tabs.includes("Attendance") ? "Attendance" : "Customers"],
  ];
  return (
    <div className="grid gap-4 lg:gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-xl font-semibold sm:text-2xl">{dayWord(lang, p.today, true)}</h1>
          <p className="mt-1 text-sm text-muted">{w("today")}: {w("in")} <span className="font-medium tabular-nums text-foreground">{formatRupees(day.inPaise)}</span>, {w("out")} <span className="font-medium tabular-nums text-foreground">{formatRupees(day.outPaise)}</span></p></div>
        <ListenButton lang={lang} what={() => spokenOverview({ balancePaise: balance, monthInPaise: now?.inPaise ?? 0, monthOutPaise: now?.outPaise ?? 0 })} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {tiles.map(([label, value, under, tab]) => (
          <button key={label} type="button" onClick={() => p.onTab(tab)} className={`${tile} hover:border-hairline-strong`}>
            <span className="block text-sm text-muted">{label}</span>
            <span className="mt-1.5 block [overflow-wrap:anywhere] text-base font-semibold tracking-tight min-[380px]:text-lg tabular-nums sm:text-2xl">{value}</span>
            <span className="mt-1 block text-xs text-muted">{under}</span>
          </button>
        ))}
      </div>

      {makes.length > 0 ? <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3">{makes.map(([t, k]) => <button key={t} type="button" onClick={() => p.onMake(t)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-hairline-strong bg-surface px-4 text-sm hover:bg-surface-raised"><Plus aria-hidden="true" className="size-4 text-primary" />{w(k)}</button>)}</div> : null}

      {p.setup}
      {p.accounts.length === 0 && !p.setup ? <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/50 bg-primary/10 p-4 text-sm"><span className="min-w-0 flex-1 basis-60">{w("firstAccount")}</span><button type="button" onClick={() => p.onTab("Accounts")} className="min-h-11 rounded-xl bg-primary px-4 font-medium text-black">{w("addAccount")}</button></div> : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-5">
        <div className="grid min-w-0 gap-4 lg:gap-5">
          {needs.length > 0 ? (
            <Panel title={w("needs")}>
              <ul className="grid gap-2 sm:grid-cols-2">
                {needs.map((n) => {
                  const [Icon, colour] = TONE[n.tone]; const there = p.tabs.includes(n.tab as Tab);
                  const inside = <><Icon aria-hidden="true" className={`size-[18px] shrink-0 ${colour}`} /><span className="min-w-0 flex-1">{needWord(lang, n.key, n.count, whole(n.paise))}</span></>;
                  return <li key={n.key}>{there ? <button type="button" onClick={() => p.onTab(n.tab as Tab)} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl bg-white/[0.04] px-3 py-2 text-left text-sm hover:bg-white/[0.08]">{inside}<ArrowRight aria-hidden="true" className="size-4 text-muted-dim" /></button> : <p className="flex min-h-11 items-center gap-2.5 rounded-xl bg-white/[0.04] px-3 py-2 text-sm">{inside}</p>}</li>;
                })}
              </ul>
            </Panel>
          ) : null}

          <Panel title={w("flow")} action={
            <div className="flex rounded-lg border border-hairline p-0.5" role="group">{(["days", "months"] as const).map((k) => <button key={k} type="button" aria-pressed={span === k} onClick={() => setSpan(k)} className={`min-h-8 rounded-md px-3 text-xs ${span === k ? "bg-white/10 text-foreground" : "text-muted"}`}>{w(k)}</button>)}</div>}>
            <FlowChart key={span} data={data} lang={lang} label={(b) => (span === "days" ? dayWord(lang, b.key) : `${monthWord(lang, b.key)} ${b.key.slice(0, 4)}`)} />
            {p.partial && span === "months" ? <p className="mt-3 text-xs text-muted">{w("partial")}</p> : null}
          </Panel>

          <Panel title={w("recent")} action={<button type="button" className={link} onClick={() => p.onTab("Entries")}>{w("seeAll")}</button>}>
            {p.entries.length === 0 ? <Empty>{w("noEntries")}</Empty> : <ul>{p.entries.slice(0, 8).map((e) => <EntryRow key={e.id} e={e} lang={lang} names={names} />)}</ul>}
          </Panel>
        </div>

        <div className="grid min-w-0 gap-4 lg:gap-5">
          <Panel title={w("newEntry")} className="hidden lg:block"><EntryForm source={p.source} /></Panel>

          <Panel title={w("whoOwes")} action={<button type="button" className={link} onClick={() => p.onTab("Customers")}>{w("seeAll")}</button>}>
            {get.people.length === 0 ? <Empty>{w("noDues")}</Empty> : <ul>{get.people.slice(0, 5).map((x) => <DueRow key={x.id} x={x} narrow due={x.duePaise} lang={lang} business={p.businessName} onOpen={() => p.onPerson(x.id)} onReceived={() => p.onEntry({ kind: "back", partyId: x.id })} />)}</ul>}
          </Panel>

          {give.people.length > 0 ? <Panel title={w("owes")}><ul>{give.people.slice(0, 5).map((x) => <li key={x.id} className="flex items-center gap-3 border-t border-hairline py-2.5 first:border-0"><button type="button" onClick={() => p.onPerson(x.id)} className="group flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"><span className="min-w-0 flex-1"><span className="block truncate text-sm group-hover:underline">{x.name}</span><span className="block text-xs text-muted">{x.partyType === "staff" ? w("salaryWord") : x.partyType === "supplier" ? w("supplier") : ""}</span></span><span className="shrink-0 text-sm font-medium tabular-nums">{formatRupees(x.duePaise)}</span></button><button type="button" onClick={() => p.onPerson(x.id)} className="min-h-10 rounded-lg border border-hairline-strong px-3 text-xs hover:bg-white/5">{w("payNow")}</button></li>)}</ul></Panel> : null}

          <Panel title={w("spent")}>
            {spent.length === 0 ? <Empty>{w("noSpend")}</Empty> : (
              <ul className="grid gap-3">{spent.map((x) => (
                <li key={x.name ?? ""} className="text-sm"><div className="flex justify-between gap-3"><span className="min-w-0 truncate">{x.name ? categoryLabel(x.name, lang) : w("other")}</span><span className="shrink-0 tabular-nums">{whole(x.paise)}</span></div>
                  <div aria-hidden="true" className="mt-1.5 h-1.5 rounded-full bg-white/[0.06]"><div className="h-full rounded-full" style={{ width: `${Math.max(2, (x.paise / spentAll) * 100)}%`, background: OUT }} /></div></li>
              ))}</ul>
            )}
          </Panel>

          <Panel title={w("accounts")}>
            {p.accounts.length === 0 ? <Empty>{w("noAccounts")}</Empty> : <ul>{p.accounts.map((a) => <li key={a.id} className="border-t border-hairline first:border-0"><button type="button" onClick={() => p.onAccount(a.id)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-sm hover:underline"><span className="min-w-0 flex-1 truncate">{a.name}</span><span className="shrink-0 tabular-nums">{signedFull(Number(a.currentBalance) || 0)}</span><ChevronRight aria-hidden="true" className="size-4 text-muted-dim" /></button></li>)}</ul>}
          </Panel>
        </div>
      </div>
    </div>
  );
}
const signedFull = (v: number) => `${v < 0 ? "−" : ""}${formatRupees(Math.abs(v))}`;

function DueRow({ x, due, lang, business, onReceived, onOpen, narrow = false }: { x: OParty; due: number; lang: Lang; business: string; onReceived: () => void; onOpen: () => void; narrow?: boolean }) {
  const small = "inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-hairline-strong px-2.5 text-xs hover:bg-white/5";
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-hairline py-2.5 first:border-0">
      <button type="button" onClick={onOpen} className="group flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
        <span className="min-w-0 flex-1"><span className="block truncate text-sm group-hover:underline">{x.name}</span>{x.phone ? <span className="block text-xs text-muted">{x.phone}</span> : null}</span>
        <span className="shrink-0 text-sm font-medium tabular-nums">{formatRupees(due)}</span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-dim" /></button>
      <div className={`flex w-full gap-2 ${narrow ? "" : "sm:w-auto"}`}>
        <button type="button" onClick={onReceived} className={small}>{word(lang, "received")}</button>
        <a href={whatsappUrl(x.phone, remindText(lang, x.name, formatRupees(due), business))} target="_blank" rel="noopener noreferrer" className={small}><MessageCircle aria-hidden="true" className="size-3.5 text-emerald-400" />{word(lang, "remind")}</a>
      </div>
    </li>
  );
}

const chip = (on: boolean) => `min-h-10 whitespace-nowrap rounded-xl border px-3 text-sm ${on ? "border-primary bg-primary/10 text-foreground" : "border-hairline-strong text-muted hover:text-foreground"}`;
function SearchBox({ lang, value, onChange }: { lang: Lang; value: string; onChange: (v: string) => void }) {
  return <label className="relative min-w-0 flex-1 basis-56"><Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-dim" /><input value={value} onChange={(e) => onChange(e.target.value)} aria-label={word(lang, "search")} placeholder={word(lang, "search")} className={`${field} !pl-9`} /></label>;
}

export function EntriesPage({ lang, title, entries, parties, partial, onNew }: { lang: Lang; title: string; entries: OEntry[]; parties: OParty[]; partial: boolean; onNew: () => void }) {
  const [q, setQ] = useState(""); const [type, setType] = useState("all"); const [show, setShow] = useState(60);
  const w = (k: WordKey) => word(lang, k);
  const names = new Map(parties.map((x) => [x.id, x.name]));
  const find = q.trim().toLowerCase();
  const list = entries.filter((e) => (type === "all" || (type === "udhaar" ? /lend|borrow/.test(e.type) : e.type === type))
    && (find === "" || [e.note, categoryName(e.categoryId), names.get(e.borrowLendId ?? ""), String(e.amount / 100)].some((x) => x?.toLowerCase().includes(find))));
  return (
    <div className="grid gap-4">
      <Heading title={title} action={<button type="button" onClick={onNew} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-medium text-black">{w("newEntry")}</button>} />
      <div className="flex flex-wrap gap-2"><SearchBox lang={lang} value={q} onChange={setQ} />
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">{([["all", w("all")], ["income", w("in")], ["expense", w("out")], ["udhaar", lang === "hi" ? "उधार" : "Udhaar"]] as const).map(([k, label]) => <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)} className={chip(type === k)}>{label}</button>)}</div></div>
      <Panel>
        {list.length === 0 ? <Empty>{entries.length === 0 ? w("noEntries") : w("noMatch")}</Empty> : <ul>{list.slice(0, show).map((e) => <EntryRow key={e.id} e={e} lang={lang} names={names} />)}</ul>}
        {list.length > show ? <button type="button" onClick={() => setShow(show + 100)} className="mt-3 min-h-11 w-full rounded-xl border border-hairline-strong text-sm hover:bg-white/5">{w("more")} ({list.length - show})</button> : null}
      </Panel>
      {partial ? <p className="text-xs text-muted">{w("partial")}</p> : null}
    </div>
  );
}
/**
 * S138: a form is behind its button until it is wanted, so the page opens on what is already there. `start` opens it
 * at once: it was asked for by name on Home, or there is nothing yet to show.
 */
export function NewForm({ label, start, children }: { label: string; start: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(start);
  return open ? <>{children}</> : (
    <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 font-medium text-background sm:w-auto sm:justify-self-start">
      <Plus aria-hidden="true" className="size-4" />{label}
    </button>
  );
}

export function Heading({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="flex min-h-11 items-center justify-between gap-3"><h1 className="text-xl font-semibold sm:text-2xl">{title}</h1>{action}</div>;
}

export function PeoplePage({ owed, lang, title, profile, parties, businessName, onEntry, onPerson, form }: { owed: OParty[]; lang: Lang; title: string; profile: Profile; parties: OParty[]; businessName: string; onEntry: (s: EntryStart) => void; onPerson: (id: string) => void; /** The form that adds someone. */ form: ReactNode }) {
  const [q, setQ] = useState(""); const [side, setSide] = useState<"all" | "toGet" | "toGive">("all");
  const w = (k: WordKey) => word(lang, k);
  const get = duesOf(parties, "toGet"); const give = duesOf([...parties, ...owed], "toGive");
  const find = q.trim().toLowerCase();
  const base: OParty[] = side === "all" ? [...parties, ...owed].sort((a, b) => Math.abs(b.netPaise ?? 0) - Math.abs(a.netPaise ?? 0) || a.name.localeCompare(b.name)) : side === "toGet" ? get.people : give.people;
  const list = base.filter((x) => find === "" || x.name.toLowerCase().includes(find) || (x.phone ?? "").includes(find));
  return (
    <div className="grid gap-4">
      <Heading title={title} />
      <div className="grid grid-cols-2 gap-3 lg:max-w-2xl">
        {([["toGet", get], ["toGive", give]] as const).map(([k, d]) => <button key={k} type="button" aria-pressed={side === k} onClick={() => setSide(side === k ? "all" : k)} className={`min-w-0 rounded-2xl border bg-surface p-4 text-left ${side === k ? "border-primary" : "border-hairline hover:border-hairline-strong"}`}><span className="block text-sm text-muted">{w(k)}</span><span className="mt-1 block [overflow-wrap:anywhere] text-base font-semibold tracking-tight min-[380px]:text-lg tabular-nums sm:text-2xl">{whole(d.totalPaise)}</span><span className="mt-1 block text-xs text-muted">{people(lang, d.people.length)}</span></button>)}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-5">
        <div className="grid min-w-0 gap-3">
          <SearchBox lang={lang} value={q} onChange={setQ} />
          <Panel>
            {list.length === 0 ? <Empty>{w("noMatch")}</Empty> : <ul>{list.slice(0, 300).map((x) => { const n = x.netPaise ?? 0; return n > 0
              ? <DueRow key={x.id} x={x} due={n} lang={lang} business={businessName} onOpen={() => onPerson(x.id)} onReceived={() => onEntry({ kind: "back", partyId: x.id })} />
              : <li key={x.id} className="border-t border-hairline first:border-0"><button type="button" onClick={() => onPerson(x.id)} className="group flex min-h-14 w-full items-center gap-3 py-2.5 text-left"><span className="min-w-0 flex-1"><span className="block truncate text-sm group-hover:underline">{x.name}</span><span className="block text-xs text-muted">{[x.phone, x.partyType === "staff" ? w("salaryWord") : x.partyType === "supplier" ? w("supplier") : ""].filter(Boolean).join(" · ")}</span></span>
                <span className="text-right text-sm tabular-nums">{n < 0 ? <><span className="block text-xs text-muted">{w("toGive")}</span>{formatRupees(-n)}</> : <span className="text-muted">{w("settled")}</span>}</span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-dim" /></button></li>; })}</ul>}
          </Panel>
        </div>
        <Panel title={w("add")}>
          {form}
          <p className="mt-3 text-xs text-muted">{isBusiness(profile) ? profileName(profile) : w("personal")}</p>
        </Panel>
      </div>
    </div>
  );
}
