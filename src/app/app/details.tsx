"use client";

/** A vehicle, a trip, an account, or one crop / booking / site / job, opened to everything written on it (S110). */
import { useState, type ReactNode, useContext } from "react";
import { ArrowLeft, ChevronRight, CircleAlert, CircleCheck, Pencil, Plus, Printer, TriangleAlert } from "lucide-react";

import { accountBook, hireDue, labelMoney, periodDays, profitLoss, vehicleMoney, within, type BookEntry, type Period } from "@/lib/app/books";
import { stillDue } from "@/lib/app/core/tripBook";
import { ownLines } from "@/lib/app/pdfText";
import { categoryLabel, categoryName } from "@/lib/app/categories";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { emptyVehicle, papersDue, PAPERS, VEHICLE_FIELDS, VEHICLE_TYPES, vehicleProblem, WARN_DAYS, type Vehicle, type VehicleDraft } from "@/lib/app/vehicles";
import { dayWord, paperWord, vehicleWord, word, type Lang, type WordKey } from "@/lib/app/words";
import { PapersPanel } from "./papers";
import { Photos } from "./photos";
import { ownerOf } from "@/lib/app/photos";
import { TripDriver, usePocket } from "./driver";
import { TripsBoard } from "./tripReport";
import { FinishForm, GotForm } from "./tripMoney";
import { Sheet, useSay, useWork, type StaffRow } from "./work";
import { HirePanel } from "./supply";
import { field, type EntryStart } from "./entry";
import { EntryRow, Heading, Open, Panel, LookContext } from "./home";

export type TripRow = { id: string; number: string; date: string; vehicleId: string; customerId: string; customerName: string; driverId: string; khalasiId: string; /** S122: the day it was over. */ endDate: string; from: string; to: string; material: string; quantity: string; unit: string; rate: string; freight: string; status: string; rst: string; challan: string; /** A truck taken on hire for this trip. */ hired?: string };
export const signed = (v: number) => `${v < 0 ? "−" : ""}${formatRupees(Math.abs(v))}`;
export const button = "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-hairline-strong px-4 text-sm hover:bg-white/5 disabled:opacity-60";
export const primary = "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 text-sm font-medium text-black hover:bg-primary-soft disabled:opacity-60";
const chip = (on: boolean) => `min-h-10 whitespace-nowrap rounded-xl border px-3 text-sm ${on ? "border-primary bg-primary/10 text-foreground" : "border-hairline-strong text-muted hover:text-foreground"}`;

export function Head({ lang, title, sub, onBack, action }: { lang: Lang; title: string; sub?: string; onBack: () => void; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={onBack} aria-label={word(lang, "goBack")} className="-ml-2 grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-white/5 hover:text-foreground"><ArrowLeft aria-hidden="true" className="size-5" /></button>
      <div className="min-w-0 flex-1"><h1 className="text-xl font-semibold [overflow-wrap:anywhere] sm:text-2xl">{title}</h1>{sub ? <p className="text-sm text-muted">{sub}</p> : null}</div>
      {action}
    </div>
  );
}
export function Figures({ list, narrow = false }: { /** In half a page: two in a row. */ narrow?: boolean; list: Array<[label: string, value: string, tone?: "good" | "bad" | "warn"]> }) {
  const colour = { good: "text-emerald-400", bad: "text-red-400", warn: "text-warning" };
  return <div className={`grid grid-cols-2 gap-3 ${narrow ? "" : "lg:grid-cols-4 lg:gap-4"}`}>{list.map(([label, value, tone]) => <div key={label} className="min-w-0 rounded-2xl border border-hairline bg-surface p-4"><p className="text-sm text-muted">{label}</p><p className={`mt-1.5 [overflow-wrap:anywhere] text-base font-semibold tracking-tight min-[380px]:text-lg tabular-nums sm:text-2xl ${tone ? colour[tone] : ""}`}>{value}</p></div>)}</div>;
}
export function Facts({ lang, rows, more = [] }: { lang: Lang; rows: Array<[WordKey, ReactNode]>; more?: Array<[string, string]> }) {
  const shown: Array<[string, ReactNode]> = [...rows.filter(([, v]) => v).map(([k, v]): [string, ReactNode] => [word(lang, k), v]), ...more];
  return shown.length === 0 ? null : <Panel title={word(lang, "facts")}><dl className="grid gap-x-6 sm:grid-cols-2">{shown.map(([k, v]) => <div key={k} className="flex min-h-10 min-w-0 items-center justify-between gap-3 border-t border-hairline text-sm"><dt className="shrink-0 text-muted">{k}</dt><dd className="min-w-0 text-right [overflow-wrap:anywhere]">{v}</dd></div>)}</dl></Panel>;
}
export function EntryList({ lang, title, entries, right, first = 50 }: { lang: Lang; title?: string; first?: number; entries: readonly BookEntry[]; right?: (e: BookEntry, i: number) => ReactNode }) {
  const [show, setShow] = useState(first);
  return (
    <Panel title={title ?? word(lang, "allEntries")}>
      {entries.length === 0 ? <p className="py-3 text-sm text-muted">{word(lang, "noneYet")}</p> : <ul>{entries.slice(0, show).map((e, i) => <EntryRow key={e.id} e={e} lang={lang} right={right?.(e, i)} />)}</ul>}
      {entries.length > show ? <button type="button" onClick={() => setShow(show + 100)} className={`${button} mt-3 w-full`}>{word(lang, "more")} ({entries.length - show})</button> : null}
    </Panel>
  );
}
/** What money went on, as bars of one colour. S113: each opens to its own entries, newest first, and each of those to its details. */
export function Spent({ lang, title, entries }: { lang: Lang; title: string; entries: readonly BookEntry[] }) {
  const { expense, expensePaise } = profitLoss(entries);
  return expense.length === 0 ? null : (
    <Panel title={title}><ul>{expense.map((x) => {
      const mine = entries.filter((e) => e.type === "expense" && categoryName(e.categoryId) === x.name).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
      return <li key={x.name ?? ""} className="border-t border-hairline text-sm first:border-0"><details className="group">
        <summary className="cursor-pointer list-none py-2.5 [&::-webkit-details-marker]:hidden"><span className="flex items-center justify-between gap-3"><span className="min-w-0 truncate">{x.name ? categoryLabel(x.name, lang === "hi") : word(lang, "other")} <span className="text-xs text-muted">({mine.length})</span></span><span className="flex shrink-0 items-center gap-2 tabular-nums">{formatRupees(x.paise)}<ChevronRight aria-hidden="true" className="size-4 text-muted-dim transition-transform group-open:rotate-90 motion-reduce:transition-none" /></span></span>
          <span aria-hidden="true" className="mt-1.5 block h-1.5 rounded-full bg-white/[0.06]"><span className="block h-full rounded-full bg-[#d95926]" style={{ width: `${Math.max(2, (x.paise / Math.max(1, expensePaise)) * 100)}%` }} /></span></summary>
        <ul className="mb-2 rounded-xl bg-white/[0.02] px-3">{mine.slice(0, 200).map((e) => <EntryRow key={e.id} e={e} lang={lang} />)}</ul>
      </details></li>;
    })}</ul></Panel>
  );
}
const result = (lang: Lang, p: number): [string, string, ("good" | "bad")?] => [word(lang, p < 0 ? "loss" : "profit"), formatRupees(Math.abs(p)), p < 0 ? "bad" : p > 0 ? "good" : undefined];
const tripName = (t: TripRow) => [t.from, t.to].filter(Boolean).join(" → ") || t.number;

/* ---- vehicles ---- */
function PaperLine({ lang, days, label, date }: { lang: Lang; days: number; label: string; date?: string }) {
  const [Icon, colour] = days < 0 ? [CircleAlert, "text-red-400"] : days <= WARN_DAYS ? [TriangleAlert, "text-warning"] : [CircleCheck, "text-emerald-400"];
  return <span className="flex items-center gap-2"><Icon aria-hidden="true" className={`size-4 shrink-0 ${colour}`} /><span className="min-w-0 flex-1">{label}{date ? <span className="block text-xs text-muted">{dayWord(lang, date)}</span> : null}</span><span className="shrink-0 text-muted">{paperWord(lang, days)}</span></span>;
}
function VehicleForm({ lang, start, ids, editing, onSave, onClose }: { lang: Lang; start: VehicleDraft; ids: readonly string[]; editing: string | null; onSave: (d: VehicleDraft, editing: string | null) => Promise<boolean>; onClose: () => void }) {
  const [d, setD] = useState(start); const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const w = (k: WordKey) => word(lang, k);
  const label = "grid min-w-0 gap-1.5 text-sm text-muted";
  const set = (k: keyof VehicleDraft) => (e: { target: { value: string } }) => { setMsg(null); setD({ ...d, [k]: e.target.value }); };
  async function save() {
    const problem = vehicleProblem(d, ids, editing);
    if (problem) { setMsg(w(({ number: "pNumber", duplicate: "pDuplicate", emi: "pEmi" } as const)[problem])); return; }
    setBusy(true); setMsg(null);
    try { if (await onSave(d, editing)) onClose(); else setMsg(w("failed")); } catch { setMsg(w("offline")); } finally { setBusy(false); }
  }
  return (
    <Panel title={editing ? w("edit") : w("addVehicle")}>
      <form onSubmit={(e) => { e.preventDefault(); if (!busy) void save(); }}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <label className={label}>{w("vehicleNo")}<input value={d.number} disabled={editing !== null} onChange={set("number")} maxLength={16} autoCapitalize="characters" className={`${field} uppercase disabled:opacity-60`} /></label>
          <label className={label}>{w("type")}<select value={d.type} onChange={set("type")} className={field}>{[...new Set([...VEHICLE_TYPES, d.type])].map((t) => <option key={t} value={t}>{vehicleWord(lang, t)}</option>)}</select></label>
          <label className={label}>{w("driver")}<input value={d.driverName} onChange={set("driverName")} maxLength={60} className={field} /></label>
          <label className={label}>{w("bought")}<input type="date" value={d.purchaseDate} onChange={set("purchaseDate")} className={field} /></label>
          {PAPERS.map((k) => <label key={k} className={label}>{w(k)}<input type="date" value={d[k]} onChange={set(k)} className={field} /></label>)}
          <label className={label}>{w("emi")}<input value={d.emiAmount} onChange={set("emiAmount")} inputMode="decimal" className={field} /></label>
          <label className={label}>{w("emiDay")}<input value={d.emiDay} onChange={set("emiDay")} inputMode="numeric" maxLength={2} className={field} /></label>
          <label className={label}>{w("emiUntil")}<input type="date" value={d.emiUntil} onChange={set("emiUntil")} className={field} /></label>
        </div>
        {msg ? <p role="alert" className="mt-3 text-sm text-red-400">{msg}</p> : null}
        <div className="mt-4 flex gap-2"><button type="submit" disabled={busy} className={primary}>{busy ? w("saving") : w("saveIt")}</button><button type="button" onClick={onClose} className={button}>{w("close")}</button></div>
      </form>
    </Panel>
  );
}
type SaveVehicle = (d: VehicleDraft, editing: string | null) => Promise<boolean>;
export function VehiclesPage({ crew, lang, title, vehicles, entries, trips, today, onOpen, onSave, monthly }: { crew: (id: string) => Array<{ id: string; name: string }>; monthly: (id: string) => { who: string; left: number }; lang: Lang; title: string; vehicles: Vehicle[]; entries: BookEntry[]; trips: TripRow[]; today: string; onOpen: (id: string) => void; onSave: SaveVehicle }) {
  const [adding, setAdding] = useState(false); const [period, setPeriod] = useState<Period | "all">("month");
  const w = (k: WordKey) => word(lang, k);
  const { from, to } = period === "all" ? { from: "0000", to: "9999" } : periodDays(period, today);
  const month = within(entries, from, to); const dues = useWork().tripBook().dues;
  // S118: the whole fleet first, then each vehicle, over the same days.
  const fleet = vehicles.reduce((s, v) => { const m = vehicleMoney(month, v.id); return { earned: s.earned + m.earnedPaise, out: s.out + m.outPaise, credit: s.credit + stillDue(dues, `veh:${v.id}`, from, to) }; }, { earned: 0, out: 0, credit: 0 });
  const span = { month: "thisMonth", last: "lastMonth", year: "thisYear", all: "allTime", custom: "allTime" }[period] as WordKey;
  return (
    <div className="grid gap-4">
      <Heading title={title} action={adding ? null : <button type="button" onClick={() => setAdding(true)} className={primary}><Plus aria-hidden="true" className="size-4" />{w("addVehicle")}</button>} />
      {adding ? <VehicleForm lang={lang} start={emptyVehicle()} ids={vehicles.map((v) => v.id)} editing={null} onSave={onSave} onClose={() => setAdding(false)} /> : null}
      {vehicles.length === 0 && !adding ? <Panel><p className="py-3 text-sm text-muted">{w("noVehicles")}</p></Panel> : null}
      {vehicles.length > 0 ? <>
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">{([["month", "thisMonth"], ["last", "lastMonth"], ["year", "thisYear"], ["all", "allTime"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={period === k} onClick={() => setPeriod(k)} className={chip(period === k)}>{w(l)}</button>)}</div>
        <section aria-label={w("allVehicles")}><p className="mb-2 text-sm text-muted">{w("allVehicles")} ({vehicles.length})</p><Figures list={[[w("vehEarned"), formatRupees(fleet.earned)], [w("out"), formatRupees(fleet.out)], result(lang, fleet.earned - fleet.out), [w("ofUdhaar"), formatRupees(fleet.credit), fleet.credit > 0 ? "warn" : undefined]]} /></section></> : null}
      <div className="grid gap-3 md:grid-cols-2 lg:gap-4">
        {vehicles.map((v) => {
          const m = vehicleMoney(month, v.id); const p = m.profitPaise; const hire = monthly(v.id); const paper = papersDue(v, today)[0];
          return (
            <button key={v.id} type="button" onClick={() => onOpen(v.id)} className="flex min-w-0 flex-col justify-start rounded-2xl border border-hairline bg-surface p-4 text-left hover:border-hairline-strong sm:p-5">
              <span className="flex items-center gap-3"><span className="min-w-0 flex-1"><span className="block truncate text-lg font-semibold">{v.number}</span><span className="block truncate text-sm text-muted">{[v.type === "other" && v.customType ? v.customType : vehicleWord(lang, v.type), crew(v.id).map((x) => x.name).join(", ") || v.driverName].filter(Boolean).join(" · ")}</span></span><ChevronRight aria-hidden="true" className="size-5 text-muted-dim" /></span>
              <span className="mt-3 grid grid-cols-3 gap-2 text-sm">{([[w("vehEarned"), formatRupees(m.earnedPaise)], [w("out"), formatRupees(m.outPaise)], [w(p < 0 ? "loss" : "profit"), formatRupees(Math.abs(p))]] as const).map(([k, x], i) => <span key={k} className="min-w-0"><span className="block text-xs text-muted">{k}</span><span className={`block truncate font-medium tabular-nums ${i === 2 && p !== 0 ? (p < 0 ? "text-red-400" : "text-emerald-400") : ""}`}>{x}</span></span>)}</span>
              <span className="mt-3 block border-t border-hairline pt-3 text-sm"><span className="block text-xs text-muted">{w(span)} · {w("trips")} {trips.filter((t) => t.vehicleId === v.id && t.date >= from && t.date <= to).length}</span>{hire.who ? <span className="mt-1 block truncate">{w("monthlyWith")}: {hire.who}</span> : null}{hire.left > 0 ? <span className="mt-1 block text-warning">{w("rentLeft")}: {hire.left}</span> : null}{paper && paper.daysLeft <= WARN_DAYS ? <span className="mt-2 block"><PaperLine lang={lang} days={paper.daysLeft} label={w(paper.key)} /></span> : null}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function VehiclePage({ crew, lang, vehicle: v, entries, trips, today, onBack, onEntry, onSave, monthlyTags, children }: { crew: Array<{ id: string; name: string }>; monthlyTags: readonly string[]; children: ReactNode; lang: Lang; vehicle: Vehicle; entries: BookEntry[]; trips: TripRow[]; today: string; onBack: () => void; onEntry: (s: EntryStart) => void; onSave: SaveVehicle }) {
  const [period, setPeriod] = useState<Period | "all">("month"); const [editing, setEditing] = useState(false);
  const w = (k: WordKey) => word(lang, k);
  const days = period === "all" ? { from: "0000", to: "9999" } : periodDays(period, today);
  const m = vehicleMoney(within(entries, days.from, days.to), v.id); const due = stillDue(useWork().tripBook().dues, `veh:${v.id}`, days.from, days.to);
  // While the truck runs monthly, what is written for it counts on that arrangement too, as in the app.
  const tags = [...new Set([`veh:${v.id}`, ...monthlyTags])];
  return (
    <div className="grid gap-4 lg:gap-5">
      <Head lang={lang} title={v.number} sub={[v.type === "other" && v.customType ? v.customType : vehicleWord(lang, v.type), crew.map((x) => x.name).join(", ") || v.driverName].filter(Boolean).join(" · ")} onBack={onBack} action={
        <div className="flex w-full gap-2 sm:w-auto"><button type="button" onClick={() => onEntry({ kind: "expense", tags, about: v.number })} className={`${primary} flex-1`}>{w("addCost")}</button><button type="button" onClick={() => onEntry({ kind: "income", tags, about: v.number })} className={`${button} flex-1`}>{w("addIncome")}</button><button type="button" onClick={() => setEditing(!editing)} aria-label={w("edit")} className={`${button} !px-3`}><Pencil aria-hidden="true" className="size-4" /></button></div>} />
      {editing ? <VehicleForm lang={lang} start={Object.fromEntries(VEHICLE_FIELDS.map((f) => [f, v[f]])) as VehicleDraft} ids={[]} editing={v.id} onSave={onSave} onClose={() => setEditing(false)} /> : null}
      <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">{([["month", "thisMonth"], ["last", "lastMonth"], ["year", "thisYear"], ["all", "allTime"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={period === k} onClick={() => setPeriod(k)} className={chip(period === k)}>{w(l)}</button>)}</div>
      <Figures list={[[w("vehEarned"), formatRupees(m.earnedPaise)], [w("out"), formatRupees(m.outPaise)], result(lang, m.profitPaise), [w("ofUdhaar"), formatRupees(due), due > 0 ? "warn" : undefined]]} />
      {children}
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5">
        <div className="grid min-w-0 gap-4 lg:gap-5">
          <TripsBoard trips={trips.filter((t) => t.vehicleId === v.id)} vehicles={[v]} vehicleId={v.id} />
          <EntryList key={period} lang={lang} entries={m.rows} first={10} />
        </div>
        <div className="grid min-w-0 gap-4 lg:gap-5">
          <Spent lang={lang} title={w("out")} entries={m.rows} />
          <PapersPanel vehicle={v} />
          <Facts lang={lang} rows={[["driver", crew.length > 0 ? <>{crew.map((x, i) => <span key={x.id}>{i > 0 ? ", " : ""}<Open kind="person" id={x.id}>{x.name}</Open></span>)}</> : v.driverName], ["bought", v.purchaseDate ? dayWord(lang, v.purchaseDate) : ""], ["emi", v.emiAmount ? formatRupees(rupeesToPaise(v.emiAmount) ?? 0) : ""], ["emiDay", v.emiDay], ["emiUntil", v.emiUntil ? dayWord(lang, v.emiUntil) : ""]]} />
        </div>
      </div>
    </div>
  );
}

/* ---- trips ---- */
export function TripList({ lang, trips }: { lang: Lang; trips: TripRow[] }) {
  const look = useContext(LookContext);
  return <ul>{trips.map((t) => (
    <li key={t.id} className="border-t border-hairline first:border-0"><Row kind="trip" id={t.id}>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm">{tripName(t)}</span>{t.vehicleId || t.hired ? <span className="block text-xs font-medium text-foreground">{t.vehicleId ? look?.vehicle(t.vehicleId) ?? t.vehicleId : `${t.hired} (${word(lang, "hiredTruck")})`}</span> : null}<span className="block text-xs text-muted">{[t.number, dayWord(lang, t.date), t.customerName, [t.quantity, t.quantity ? t.unit : "", t.material].filter(Boolean).join(" ")].filter(Boolean).join(" · ")}</span></span>
      <span className="shrink-0 text-right text-sm tabular-nums">{t.freight ? formatRupees(rupeesToPaise(t.freight) ?? 0) : ""}<span className={`block text-xs ${t.status === "open" ? "text-warning" : "text-muted"}`}>{word(lang, t.status === "open" ? "open" : "closed")}</span></span></Row></li>
  ))}</ul>;
}
function Row({ kind, id, children }: { kind: "trip"; id: string; children: ReactNode }) {
  return <div className="[&>button]:flex [&>button]:min-h-14 [&>button]:w-full [&>button]:items-center [&>button]:gap-3 [&>button]:py-2.5 [&>button]:!text-foreground [&>button]:!no-underline"><Open kind={kind} id={id}>{children}<ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-dim" /></Open></div>;
}

export function TripPage({ lang, trip: t, entries, vehicle, driver, khalasi, staffMember, onBack, onEntry, onStatus, actions, raw }: { lang: Lang; trip: TripRow; raw: unknown; entries: BookEntry[]; vehicle: string; driver: string; khalasi: string; staffMember: StaffRow | null; onBack: () => void; onEntry: (s: EntryStart) => void; onStatus: (status: "open" | "closed", endDate?: string) => Promise<boolean>; actions: ReactNode }) {
  const [busy, setBusy] = useState(false); const [failed, setFailed] = useState(false); const [sheet, setSheet] = useState<"give" | "settle" | "costs" | "got" | "finish" | null>(null); const pocket = usePocket(staffMember?.id ?? "-");
  const wk = useWork(); const say = useSay(); const w = (k: WordKey) => word(lang, k);
  const s = wk.tripBook().sheets.find((x) => x.trip.id === t.id); const rows = labelMoney(entries, `trip:${t.id}`).rows;
  if (!s) return null;
  const hire = hireDue(raw); const left = s.unwrittenPaise; const due = s.duePaise + left; const closed = t.status !== "open"; const about = `${t.number} · ${tripName(t)}`;
  const tags = [...(t.vehicleId ? [`veh:${t.vehicleId}`] : []), ...(t.customerId ? [`cust:${t.customerId}`] : []), `trip:${t.id}`];
  const ref = { id: t.id, number: t.number, vehicleId: t.vehicleId, customerId: t.customerId };
  async function reopen() { setBusy(true); setFailed(false); try { if (!(await onStatus("open"))) setFailed(true); } catch { setFailed(true); } finally { setBusy(false); } }
  const days = s.days > 0 ? say(`${s.days} ${s.days === 1 ? "day" : "days"}`, `${s.days} din`, `${s.days} दिन`) : "";
  const until = closed ? (t.endDate ? dayWord(lang, t.endDate) : "") : "";
  const who = t.customerName || say("the customer", "Customer", "ग्राहक");
  const money = "flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-hairline bg-surface px-4 py-3 text-sm sm:px-5";
  return (
    <div className="grid gap-4 lg:gap-5">
      <Head lang={lang} title={tripName(t)} sub={[t.number, `${dayWord(lang, t.date)}${until && t.endDate !== t.date ? ` → ${until}` : ""}`, days, w(closed ? "closed" : "open")].filter(Boolean).join(" · ")} onBack={onBack} action={
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
          <button type="button" onClick={() => setSheet("costs")} className={primary}>{w("addCost")}</button>
          <button type="button" disabled={busy} onClick={() => (closed ? void reopen() : setSheet("finish"))} className={button}>{w(closed ? "reopen" : "finish")}</button>{actions}</div>} />
      {failed ? <p role="alert" className="text-sm text-red-400">{w("failed")}</p> : null}
      <Figures list={[[w("earned"), formatRupees(s.earnedPaise)], [w("out"), formatRupees(s.spentPaise + hire)], result(lang, s.profitPaise), [`${say("Per day", "Har din ka", "हर दिन का")}${days ? ` (${days})` : ""}`, s.days > 0 ? signed(s.perDayPaise) : "-", s.days === 0 || s.perDayPaise === 0 ? undefined : s.perDayPaise < 0 ? "bad" : "good"]]} />
      {due > 0 ? <div className={money}><span className="min-w-0 flex-1 basis-56">{s.duePaise > 0 ? <span className="block text-warning">{say(`${formatRupees(s.duePaise)} still to come from ${who}`, `${who} se ${formatRupees(s.duePaise)} lena baaki`, `${who} से ${formatRupees(s.duePaise)} लेना बाकी`)}</span> : null}{left > 0 ? <span className="block text-warning">{w("notWritten")}: {formatRupees(left)}</span> : null}{s.paidPaise > 0 ? <span className="block text-muted">{w("gotAll")}: {formatRupees(s.paidPaise)}</span> : null}</span>
        <button type="button" onClick={() => setSheet("got")} className={primary}>{say("Money received", "Paisa mila", "पैसा मिला")}</button></div>
        : s.creditPaise > 0 ? <p className={`${money} text-emerald-400`}><CircleCheck aria-hidden="true" className="size-4 shrink-0" />{say(`${who} has paid all of it: ${formatRupees(s.paidPaise)}`, `${who} ne poora paisa de diya: ${formatRupees(s.paidPaise)}`, `${who} ने पूरा पैसा दे दिया: ${formatRupees(s.paidPaise)}`)}</p> : null}
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5">
        <div className="grid min-w-0 gap-4 lg:gap-5"><HirePanel trip={t} raw={raw} />{t.hired ? null : <TripDriver driver={staffMember} khalasi={t.khalasiId ? { id: t.khalasiId, name: khalasi } : null} days={s.days} closed={closed} trip={ref} date={t.endDate || t.date} open={sheet === "got" || sheet === "finish" ? null : sheet} onOpen={setSheet} />}<EntryList lang={lang} entries={rows} /><button type="button" onClick={() => onEntry({ kind: "expense", tags, about, staffId: staffMember?.id, accountId: pocket?.id })} className={`${button} w-fit`}>{say("Expense with quantity and rate", "Kitna aur rate wala kharcha", "मात्रा और रेट वाला ख़र्च")}</button></div>
        <div className="grid min-w-0 gap-4 lg:gap-5">
          <Facts lang={lang} rows={[["customer", t.customerName ? <Open key="c" kind="person" id={t.customerId}>{t.customerName}</Open> : ""], ["vehicle", vehicle ? <Open key="v" kind="vehicle" id={t.vehicleId}>{vehicle}</Open> : t.hired ? `${t.hired} (${w("hiredTruck")})` : ""], ["driver", driver ? <Open key="d" kind="person" id={t.driverId}>{driver}</Open> : ""], ["material", t.material], ["qty", t.quantity ? `${t.quantity} ${t.unit}` : ""], ["rate", t.rate], ["freight", s.trip.freightPaise > 0 ? formatRupees(s.trip.freightPaise) : ""], ["rst", t.rst], ["challanNo", t.challan]]} more={[...(khalasi ? [[say("Helper (khalasi)", "Khalasi", "ख़लासी"), khalasi] as [string, string]] : []), ...ownLines((raw as { extra?: unknown } | null)?.extra)]} />
          <Panel title={t.challan || t.rst ? `${w("tripPapers")} · ${[t.challan, t.rst].filter(Boolean).join(" · ")}` : w("tripPapers")}><Photos owner={ownerOf("trip", t.id)} /></Panel>
          <Spent lang={lang} title={w("out")} entries={rows} />
        </div>
      </div>
      {sheet === "got" ? <Sheet title={`${say("Money received", "Paisa mila", "पैसा मिला")}: ${t.number}`} onClose={() => setSheet(null)}><GotForm trip={ref} name={t.customerName} tags={tags} duePaise={s.duePaise} leftPaise={left} driver={staffMember} onDone={() => setSheet(null)} /></Sheet> : null}
      {sheet === "finish" ? <Sheet title={`${w("finish")}: ${about}`} onClose={() => setSheet(null)}><FinishForm start={t.date} profitPaise={s.profitPaise} onSave={(end) => onStatus("closed", end)} onDone={() => setSheet(pocket && Math.round(Number(pocket.currentBalance) || 0) !== 0 ? "settle" : null)} /></Sheet> : null}
    </div>
  );
}

/* ---- an account's book ---- */
export function AccountPage({ lang, account, entries, onBack, onPrint, actions }: { lang: Lang; account: { id: string; name: string; currentBalance: number }; entries: BookEntry[]; onBack: () => void; onPrint: () => void; actions: ReactNode }) {
  const b = accountBook(account.id, entries, Math.round(Number(account.currentBalance) || 0));
  const inn = b.rows.reduce((s, r) => s + Math.max(0, r.change), 0); const out = b.rows.reduce((s, r) => s + Math.max(0, -r.change), 0);
  const w = (k: WordKey) => word(lang, k);
  return (
    <div className="grid gap-4 lg:gap-5">
      <Head lang={lang} title={account.name} sub={w("cashBook")} onBack={onBack} action={<div className="flex gap-2">{actions}<button type="button" onClick={onPrint} className={button}><Printer aria-hidden="true" className="size-4 text-muted" />{w("print")}</button></div>} />
      <Figures list={[[w("balance"), signed(Math.round(Number(account.currentBalance) || 0))], [w("in"), formatRupees(inn)], [w("out"), formatRupees(out)], [w("opening"), signed(b.openingPaise)]]} />
      <EntryList lang={lang} entries={b.rows.map((r) => r.entry)} right={(_e, i) => <span className="block text-xs font-normal text-muted">{w("balance")} {signed(b.rows[i]?.after ?? 0)}</span>} />
    </div>
  );
}

/** A crop, a booking, a site or a job: its money and every entry on it. */
export function LabelPage({ lang, title, sub, tag, entries, facts, onBack, children }: { lang: Lang; title: string; sub: string; tag: string; entries: BookEntry[]; facts: Array<[WordKey, ReactNode]>; onBack: () => void; children?: ReactNode }) {
  const m = labelMoney(entries, tag); const due = stillDue(useWork().tripBook().dues, tag); const w = (k: WordKey) => word(lang, k);
  return (
    <div className="grid gap-4 lg:gap-5">
      <Head lang={lang} title={title} sub={sub} onBack={onBack} />
      {children}
      <Figures list={[[w("in"), formatRupees(m.inPaise)], [w("out"), formatRupees(m.outPaise)], result(lang, m.inPaise + m.creditPaise - m.outPaise), [w("onUdhaar"), formatRupees(due), due > 0 ? "warn" : undefined]]} />
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5"><EntryList lang={lang} entries={m.rows} /><div className="grid min-w-0 gap-4 lg:gap-5"><Facts lang={lang} rows={facts} /><Spent lang={lang} title={w("out")} entries={m.rows} /></div></div>
    </div>
  );
}
