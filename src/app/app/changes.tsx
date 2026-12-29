"use client";

/** Putting right what is already written (S111): a supply bill, a trip, a person's details; and adding a business. */
import { useState } from "react";
import { ArrowLeftRight, Pencil, Printer, Trash2 } from "lucide-react";

import { billTotalPaise, linePaise } from "@/lib/app/billPrint";
import { ofTrip } from "@/lib/app/driverCash";
import type { OParty } from "@/lib/app/overview";
import { formatRupees, isBusiness, OFFERED, profileName, type PackId } from "@/lib/app/profiles";
import type { SafeBill } from "@/lib/app/safe";
import { billAdjust, billInputs, billLines, inputPaise, recordId, removeItem, withRecord, type BillInput } from "@/lib/app/writes";
import { word } from "@/lib/app/words";
import { button, Head, primary, type TripRow } from "./details";
import { field } from "./entry";
import { Panel } from "./home";
import { PartyForm, TransferForm } from "./money";
import { fromRows, OwnLines, toRows, type OwnRow } from "./pieces";
import { TripPdfChoice } from "./tripReport";
import { TripForm } from "./trips";
import type { Business } from "@/lib/app/billPrint";
import { GSTIN_OK } from "./setup";
import { amountOf, tripDues, type TripRecord } from "@/lib/app/business";
import { ownPart, tripsOnKhata } from "@/lib/app/core/supplyHelp";
import { khataRows } from "@/lib/app/customerBook";
import { LoadAmount, TripPicker } from "./supply";
import { ActionForm, Confirm, hasAllSince, Sheet, small, useSay, useSheet, useWork } from "./work";

const UNITS = ["ton", "kg", "quintal", "cft", "brass", "nos", "trip", "litre"];

/** The rows of a bill already made. The customer's due moves by the difference, as in the app. */
export function EditBill({ bill, raw, vehicles, trips, taken, onBack }: { bill: SafeBill; raw: unknown; trips: readonly TripRecord[]; /** On another bill. */ taken: ReadonlySet<string>; vehicles: ReadonlyArray<{ id: string; number: string }>; onBack: () => void }) {
  const w = useWork(); const t = useSay();
  const before = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const [lines, setLines] = useState<BillInput[]>(() => billInputs(before.lines)); const [own, setOwn] = useState<OwnRow[][]>(() => billInputs(before.lines).map((l) => toRows(l.extra))); const [notes, setNotes] = useState(bill.notes ?? ""); const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const total = lines.reduce((s, l) => s + inputPaise(l), 0); const was = billTotalPaise(bill); const mine = new Set([...taken, ...lines.map((l) => l.tripId ?? "")].filter(Boolean));
  const part = (list: readonly BillInput[]) => ownPart(list.map((l) => ({ paise: inputPaise(l), khata: l.khata })));
  const set = (i: number, p: Partial<BillInput>) => { setMsg(null); setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l))); };
  async function save() {
    if (total <= 0) { setMsg(word(w.lang, "pLine")); return; }
    setBusy(true); setMsg(null);
    try {
      const dues = tripDues(lines, tripsOnKhata(khataRows(w.entries), bill.customerId ?? ""), trips, bill.customerId ?? "", inputPaise);
      const move = billAdjust({ id: bill.id, number: bill.number ?? "", customerId: bill.customerId ?? "" }, part(billInputs(before.lines)), part(dues.lines));
      // The due first: if it is refused, the bill has not changed either.
      if (move && !(await w.add(move))) { setMsg(word(w.lang, "failed")); return; }
      const ok = await w.change("supply-bills.json", (f) => withRecord(f, "bills", bill.id, (b) => ({ ...b, lines: billLines(b.lines, dues.lines, recordId), columns: [...new Set([...(Array.isArray(b.columns) ? (b.columns as string[]) : []), ...lines.flatMap((l) => Object.keys(l.extra ?? {}))])], notes: notes.trim(), editedAt: new Date().toISOString() })));
      if (!ok) {
        // Take the difference back, so the due still agrees with the bill as it stands.
        if (move) await w.add({ ...move, type: move.type === "lend" ? "lend_repayment" : "lend", note: `${move.note} (undone)` });
        setMsg(word(w.lang, "failed")); return;
      }
      for (const d of dues.plans) if (!(await w.add(d.plan, d.day))) { w.reload(); setMsg(t("The bill is saved, but a trip was not added to the balance. Open the customer to add it.", "Bill save hua, par ek trip baaki mein nahi judi. Customer kholkar jod do.", "बिल सेव हुआ, पर एक ट्रिप बाकी में नहीं जुड़ी। ग्राहक खोलकर जोड़ दें।")); return; }
      w.reload(); onBack();
    } catch { setMsg(word(w.lang, "offline")); } finally { setBusy(false); }
  }
  const label = "grid min-w-0 gap-1.5 text-sm text-muted";
  const cell = (i: number, k: "vehicle" | "rst" | "challan" | "place" | "material" | "quantity" | "rate", l: string, n = false) => <label className={label}>{l}<input value={lines[i]?.[k] ?? ""} list={k === "vehicle" ? "aqvik-trucks-edit" : undefined} onChange={(e) => set(i, { [k]: e.target.value })} inputMode={n ? "decimal" : undefined} maxLength={40} className={field} /></label>;
  return (
    <div className="grid gap-4 lg:gap-5">
      <Head lang={w.lang} title={`${word(w.lang, "editBill")} ${bill.number ?? ""}`} sub={bill.customerName} onBack={onBack} />
      <Panel>
        <p className="mb-3 text-sm text-muted">{word(w.lang, "noHint")}</p>
        {bill.customerId ? <div className="mb-4"><TripPicker customerId={bill.customerId} trips={trips} taken={mine} vehicles={vehicles} onBring={(more) => { setMsg(null); setLines([...lines, ...more.map((l) => ({ ...l, ...(amountOf(l) > 0 ? { keptPaise: amountOf(l) } : {}) }))]); setOwn([...lines.map((_, i) => own[i] ?? []), ...more.map((l) => toRows(l.extra))]); }} /></div> : null}
        <div className="grid gap-3">{lines.map((l, i) => (
          <fieldset key={l.id || i} className="min-w-0 rounded-xl border border-hairline-strong p-3">
            <div className="mb-2 flex min-h-8 items-center justify-between gap-3 text-sm"><span className="text-muted">{word(w.lang, "load")} {i + 1}</span><span className="flex items-center gap-3"><b className="font-medium tabular-nums">{formatRupees(inputPaise(l))}</b>{lines.length > 1 ? <button type="button" onClick={() => { setLines(lines.filter((_, j) => j !== i)); setOwn(own.filter((_, j) => j !== i)); }} className="min-h-9 text-xs text-muted hover:text-foreground">{word(w.lang, "removeLoad")}</button> : null}</span></div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <label className={label}>{word(w.lang, "date")}<input type="date" value={l.date} onChange={(e) => set(i, { date: e.target.value })} className={field} /></label>
              {cell(i, "vehicle", word(w.lang, "truckNo"))}{cell(i, "rst", word(w.lang, "rst"))}{cell(i, "challan", word(w.lang, "challanNo"))}{cell(i, "place", word(w.lang, "place"))}{cell(i, "material", word(w.lang, "material"))}{cell(i, "quantity", word(w.lang, "qty"), true)}
              <label className={label}>{word(w.lang, "unit")}<select value={l.unit} onChange={(e) => set(i, { unit: e.target.value })} className={field}>{[...new Set([...UNITS, l.unit])].map((u) => <option key={u}>{u}</option>)}</select></label>{cell(i, "rate", word(w.lang, "rate"), true)}<LoadAmount key={l.id || l.tripId || i} line={l} onChange={(keptPaise) => set(i, { keptPaise })} />
            </div>
            <div className="mt-3"><OwnLines lang={w.lang} rows={own[i] ?? []} onRows={(r) => { setOwn(lines.map((_, j) => (j === i ? r : own[j] ?? []))); set(i, { extra: fromRows(r) }); }} /></div>
          </fieldset>
        ))}<datalist id="aqvik-trucks-edit">{vehicles.map((v) => <option key={v.id} value={v.number} />)}</datalist></div>
        <button type="button" onClick={() => { const l = lines[lines.length - 1]; setLines([...lines, { date: l?.date ?? w.today, rst: "", vehicle: "", place: l?.place ?? "", material: l?.material ?? "", quantity: "", unit: l?.unit ?? "ton", rate: l?.rate ?? "" }]); }} className={`${button} mt-3`}>{word(w.lang, "addLoad")}</button>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} aria-label={word(w.lang, "note")} placeholder={word(w.lang, "note")} maxLength={300} className={`${field} mt-3`} />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4"><p className="text-sm text-muted">{word(w.lang, "total")} <b className="ml-1 text-2xl font-semibold tabular-nums text-foreground">{formatRupees(total)}</b>{total !== was ? <span className="block">{t("was", "pehle", "पहले")} {formatRupees(was)}</span> : null}</p><button type="button" disabled={busy} onClick={() => void save()} className={`${primary} min-h-12 px-6`}>{busy ? word(w.lang, "saving") : word(w.lang, "saveBill")}</button></div>
        {msg ? <p role="alert" className="mt-3 text-sm text-red-400">{msg}</p> : null}
      </Panel>
    </div>
  );
}

export function BillActions({ bill, onEdit }: { bill: SafeBill; onEdit: () => void }) {
  const w = useWork(); const t = useSay(); const [ask, setAsk] = useState(false);
  async function cancel(): Promise<string | null> {
    const move = billAdjust({ id: bill.id, number: bill.number ?? "", customerId: bill.customerId ?? "" }, ownPart(bill.lines.map((l) => ({ paise: linePaise(l), khata: l.khata }))), 0, true);
    if (move && !(await w.add(move))) return word(w.lang, "failed");
    if (await w.change("supply-bills.json", (f) => withRecord(f, "bills", bill.id, (b) => ({ ...b, status: "cancelled" })))) return null;
    if (move) await w.add({ ...move, type: "lend", note: `${move.note} (undone)` });
    return word(w.lang, "failed");
  }
  return <span className="flex gap-2"><button type="button" onClick={onEdit} className={small}>{word(w.lang, "edit")}</button><button type="button" onClick={() => setAsk(true)} className={`${small} text-muted`}>{t("Cancel", "Cancel", "रद्द करें")}</button>
    {ask ? <Sheet title={bill.number ?? ""} onClose={() => setAsk(false)}><Confirm text={`${word(w.lang, "cancelBillSure")}${bill.lines.some((l) => l.khata) ? ` ${t("Its trips stay on udhaar by themselves.", "Iski trips apne aap udhaar mein rahengi.", "इसकी ट्रिप अपने आप उधार में रहेंगी।")}` : ""}`} label={word(w.lang, "cancelBill")} onYes={cancel} onDone={() => setAsk(false)} /></Sheet> : null}</span>;
}

/** A trip's own corrections. Its money entries are put right where they are, one by one, as in the app. */
/** The number the app gives a bilty is its own, not a line to edit. */
const ownOf = (extra: unknown) => Object.fromEntries(Object.entries(extra && typeof extra === "object" ? (extra as Record<string, unknown>) : {}).filter(([k]) => k !== "LR no"));
export function TripActions({ trip, raw, billed, vehicles, onPrint, onGone }: { trip: TripRow; raw: unknown; billed: boolean; vehicles: ReadonlyArray<{ id: string; number: string }>; onPrint: () => void; onGone: () => void }) {
  const w = useWork(); const { sheet, show, close } = useSheet<"edit" | "off" | "pdf">();
  async function remove(): Promise<string | null> {
    if (billed) return word(w.lang, "tripBilled");
    if (!hasAllSince(w, trip.date)) return word(w.lang, "inApp");
    const now = new Date().toISOString();
    if (!(await w.push(w.entries.filter((e) => ofTrip(e, trip.id)).map((e) => removeItem(e, now))))) return word(w.lang, "failed");
    return (await w.change("trips.json", (f) => withRecord(f, "trips", trip.id, () => null))) ? null : word(w.lang, "failed");
  }
  return (
    <>
      <button type="button" onClick={() => show("pdf")} className={button}><Printer aria-hidden="true" className="size-4 text-muted" />PDF</button>
      <button type="button" onClick={() => show("edit")} className={button}><Pencil aria-hidden="true" className="size-4 text-muted" />{word(w.lang, "edit")}</button>
      <button type="button" onClick={() => show("off")} aria-label={word(w.lang, "delTrip")} className={`${button} !px-3 text-muted`}><Trash2 aria-hidden="true" className="size-4" /></button>
      {sheet === "pdf" ? <Sheet title={`PDF: ${trip.number}`} onClose={close}><TripPdfChoice trip={trip} onCustomer={onPrint} onDone={close} /></Sheet> : null}
      {sheet === "edit" ? <Sheet title={`${word(w.lang, "editTrip")} ${trip.number}`} onClose={close} wide><TripForm trip={trip} raw={raw} extra={ownOf((raw as { extra?: unknown } | null)?.extra)} billed={billed} vehicles={vehicles} onDone={close} /></Sheet> : null}
      {sheet === "off" ? <Sheet title={trip.number} onClose={close}><Confirm text={word(w.lang, "delTripSure")} label={word(w.lang, "delTrip")} onYes={remove} onDone={() => { close(); onGone(); }} /></Sheet> : null}
    </>
  );
}

export function EditPerson({ person, onSave }: { person: OParty; onSave: Parameters<typeof PartyForm>[0]["onSave"] }) {
  const w = useWork(); const [open, setOpen] = useState(false);
  return <><button type="button" onClick={() => setOpen(true)} className={button}><Pencil aria-hidden="true" className="size-4 text-muted" />{word(w.lang, "edit")}</button>{open ? <Sheet title={person.name} onClose={() => setOpen(false)}><PartyForm person={person} onSave={onSave} onDone={() => setOpen(false)} /></Sheet> : null}</>;
}
export function TransferButton({ from }: { from: string }) {
  const w = useWork(); const t = useSay(); const [open, setOpen] = useState(false);
  if (w.accounts.length < 2) return null;
  return <><button type="button" onClick={() => setOpen(true)} className={button}><ArrowLeftRight aria-hidden="true" className="size-4 text-muted" />{t("Transfer", "Transfer", "ट्रांसफ़र")}</button>{open ? <Sheet title={t("Move money between accounts", "Ek account se dusre mein", "एक खाते से दूसरे में")} onClose={() => setOpen(false)}><TransferForm from={from} onDone={() => setOpen(false)} /></Sheet> : null}</>;
}

const PACKS: readonly PackId[] = ["transport", "dairy", "kirana", "thela", "medical", "mobile", "garment", "hardware", "dhaba", "wholesale", "contractor", "gym", "coaching", "rental", "farmer", "driver", "hotel", "events", "jeweller", "aadhat", "service", "maker", "freelance", "general"];
export function AddBusiness({ taken, onSave, onDone }: { taken: readonly PackId[]; onSave: (pack: PackId, name: string, details: Business) => Promise<string | null>; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const more = (v: Record<string, string>) => v.more === "1";
  const left = PACKS.filter((p) => OFFERED.includes(p) && !taken.includes(p) && isBusiness({ id: "", packId: p }));
  if (left.length === 0) return <p className="text-sm text-muted">{t("Every kind of business offered now is already added.", "Abhi jo business milte hain, sab jud chuke hain.", "अभी जो कारोबार मिलते हैं, सब जुड़ चुके हैं।")}</p>;
  return <ActionForm onDone={onDone} fields={[{ k: "pack", label: word(w.lang, "businessKind"), type: "select", wide: true, options: left.map((p) => [p, profileName({ id: "", packId: p })] as const) }, { k: "name", label: t("Company or business name", "Company ya business ka naam", "कंपनी या कारोबार का नाम"), optional: true, wide: true },
    { k: "more", label: t("Add address, phone and GST now (for bills)", "Pata, phone aur GST abhi bharein (bill ke liye)", "पता, फ़ोन और जीएसटी अभी भरें (बिल के लिए)"), type: "check" },
    { k: "legalName", label: t("Owner's name", "Malik ka naam", "मालिक का नाम"), optional: true, show: more }, { k: "phone", label: t("Phone", "Phone", "फ़ोन"), type: "phone", optional: true, show: more }, { k: "address", label: t("Address", "Pata", "पता"), optional: true, wide: true, show: more }, { k: "gstin", label: "GSTIN", optional: true, wide: true, show: more }]}
    onSave={(v) => { const gstin = (v.gstin ?? "").replace(/\s/g, "").toUpperCase(); if (more(v) && gstin && !GSTIN_OK.test(gstin)) return Promise.resolve(t("GSTIN has 15 letters and numbers. Check it, or leave it empty.", "GSTIN 15 ank-akshar ka hota hai. Jaancho, ya khali chhodo.", "GSTIN 15 अंक-अक्षर का होता है। जाँचें, या खाली छोड़ें।"));
      return onSave(v.pack as PackId, v.name ?? "", more(v) ? { legalName: v.legalName, phone: v.phone, address: v.address, gstin } : {}); }} />;
}
