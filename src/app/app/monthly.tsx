"use client";

/**
 * A vehicle that stays with one party for a fixed amount a month (S112), kept
 * in the app's own file, so either side sees what the other set. It is set
 * once, from the truck or from the customer; then each month is one press,
 * and that one entry is the customer's udhaar, the truck's earning and the
 * month's sale together.
 */
import { useState } from "react";
import { Check, Pencil, Plus } from "lucide-react";

import { billedMonths, contractMonths, contractProblem, daysInMonth, daysWorked, editProblem, isActive, monthOf, parseContracts, contractOf, proRate, rentDay, rentEvent, rentKey, rupeesToPaise, type BillMode, type Contract, type ContractRow } from "@/lib/app/core/contract";
import type { OParty } from "@/lib/app/overview";
import type { Vehicle } from "@/lib/app/vehicles";
import { recordId, RENT_NAMESPACE, tagText, uuid5, type WEntry } from "@/lib/app/writes";
import { dayWord, monthWord, word } from "@/lib/app/words";
import { button, primary } from "./details";
import { Open, Panel } from "./home";
import { ActionForm, hasAllSince, partyId, partyName, rs, Sheet, small, useSay, useSheet, useWork, type Field } from "./work";

export const contractRows = (entries: readonly WEntry[]): ContractRow[] => entries.map((e) => ({ type: e.type, amount: Math.round(Number(e.amount) || 0), accountId: e.accountId ?? null, tags: tagText(e.tags) }));
const FILE = "contracts.json";
const paise = (c: Contract) => rupeesToPaise(c.monthlyRate) ?? 0;

export function MonthlyPanel({ vehicleId, customer, vehicles }: { vehicleId?: string; customer?: OParty; vehicles: readonly Vehicle[] }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"new" | { edit: Contract } | { rent: Contract; month: string }>();
  const all = parseContracts(w.file(FILE)); const [older, setOlder] = useState(false);
  const mine = all.filter((c) => (vehicleId ? c.vehicleId === vehicleId : c.customerId === customer?.id)).sort((a, b) => Number(isActive(b)) - Number(isActive(a)) || b.startDate.localeCompare(a.startDate));
  const running = mine.filter(isActive); const canAdd = vehicleId ? running.length === 0 : true;
  const number = (id: string) => vehicles.find((v) => v.id === id)?.number ?? id;
  const title = t("Monthly hire", "Mahine wali gaadi", "महीने वाली गाड़ी");
  return (
    <Panel title={title} action={canAdd && mine.length > 0 ? <button type="button" onClick={() => show("new")} className={small}><Plus aria-hidden="true" className="size-3.5" />{t("Add", "Jodo", "जोड़ें")}</button> : null}>
      {mine.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 py-1"><p className="max-w-xl text-sm text-muted">{vehicleId
          ? t("Does this vehicle stay with one party for a fixed amount a month? Set it once. Each month's rent then goes to their udhaar and this vehicle's earning together.", "Gaadi kisi party ke paas mahine ke fixed paise par chalti hai? Ek baar set karo. Har mahine ka kiraya unke udhaar aur gaadi ki kamai mein ek saath judega.", "गाड़ी किसी पार्टी के पास महीने की तय रकम पर चलती है? एक बार सेट करें। हर महीने का किराया उनके उधार और गाड़ी की कमाई में एक साथ जुड़ेगा।")
          : t("No vehicle of yours runs monthly with this customer.", "Is customer ke paas koi gaadi mahine par nahi chal rahi.", "इस ग्राहक के पास कोई गाड़ी महीने पर नहीं चल रही।")}</p>
          <button type="button" onClick={() => show("new")} className={button}>{t("Put on monthly", "Mahine par lagao", "महीने पर लगाएँ")}</button></div>
      ) : <div className="grid gap-4">{(older ? mine : mine.slice(0, Math.max(1, running.length))).map((c) => <OneContract key={c.id} c={c} name={vehicleId ? <Open kind="person" id={c.customerId}>{c.customerName}</Open> : <Open kind="vehicle" id={c.vehicleId}>{number(c.vehicleId)}</Open>} onEdit={() => show({ edit: c })} onRent={(month) => show({ rent: c, month })} />)}
        {!older && mine.length > Math.max(1, running.length) ? <button type="button" onClick={() => setOlder(true)} className={small}>{t("Show ended ones", "Band ho chuki dikhao", "बंद हो चुकी दिखाएँ")}</button> : null}</div>}
      {sheet === "new" ? <Sheet title={vehicleId ? number(vehicleId) : customer?.name ?? title} onClose={close}><ContractForm contract={null} all={all} vehicleId={vehicleId} customer={customer} vehicles={vehicles} onDone={close} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "edit" in sheet ? <Sheet title={`${number(sheet.edit.vehicleId)} · ${sheet.edit.customerName}`} onClose={close}><ContractForm contract={sheet.edit} all={all} vehicles={vehicles} onDone={close} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "rent" in sheet ? <Sheet title={`${t("Rent", "Kiraya", "किराया")}: ${monthWord(w.lang, sheet.month)}`} onClose={close}><RentForm c={sheet.rent} month={sheet.month} onDone={close} /></Sheet> : null}
    </Panel>
  );
}

function OneContract({ c, name, onEdit, onRent }: { c: Contract; name: React.ReactNode; onEdit: () => void; onRent: (month: string) => void }) {
  const w = useWork(); const t = useSay(); const [all, setAll] = useState(false);
  const billed = billedMonths(contractRows(w.entries), c.id); const months = contractMonths(c, w.today).reverse(); const now = w.today.slice(0, 7);
  const owed = Math.max(0, w.people.find((p) => p.id === c.customerId)?.netPaise ?? 0);
  // Months not added always show; of those added, the last three do.
  const shown = months.filter((m, i) => all || i < 3 || !billed.has(m));
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><p className="font-medium">{name} · {rs(paise(c))} {t("a month", "mahina", "महीना")}</p>
          <p className="text-sm text-muted">{[isActive(c) ? `${t("since", "kab se:", "कब से:")} ${dayWord(w.lang, c.startDate)}` : `${dayWord(w.lang, c.startDate)} - ${dayWord(w.lang, c.endDate)} (${t("ended", "band", "बंद")})`, c.note].filter(Boolean).join(" · ")}</p>
          {owed > 0 ? <p className="mt-1 text-sm text-warning">{c.customerName}: {t("owes in all", "kul lena hai", "कुल लेना है")} {rs(owed)}</p> : null}</div>
        <div className="flex gap-2">{owed > 0 ? <button type="button" onClick={() => w.write({ kind: "back", partyId: c.customerId })} className={button}>{t("Money received", "Paisa mila", "पैसा मिला")}</button> : null}<button type="button" onClick={onEdit} aria-label={word(w.lang, "edit")} className={`${button} !px-3`}><Pencil aria-hidden="true" className="size-4" /></button></div>
      </div>
      <ul className="mt-3">{shown.map((m) => {
        const entry = w.entries.find((e) => contractOf(tagText(e.tags)) === c.id && monthOf(tagText(e.tags)) === m); const full = hasAllSince(w, `${m}-01`);
        const days = daysWorked(c, m, w.today); const amount = proRate(paise(c), days, m);
        return <li key={m} className="flex min-h-14 items-center gap-3 border-t border-hairline py-2 text-sm"><span className="min-w-0 flex-1">{monthWord(w.lang, m)}<span className="block text-xs text-muted">{entry ? (entry.type === "income" ? t("received", "paisa mila", "पैसा मिला") : t("on udhaar", "udhaar mein juda", "उधार में जुड़ा")) : `${m === now && isActive(c) ? `${t("still running", "abhi chal raha hai", "अभी चल रहा है")} · ` : ""}${days} ${t("days", "din", "दिन")}`}</span></span>
          <span className="tabular-nums">{rs(entry ? Math.round(Number(entry.amount) || 0) : amount)}</span>
          {entry ? <Check aria-label={t("added", "juda hua", "जुड़ा हुआ")} className="size-5 text-emerald-400" /> : full ? <button type="button" onClick={() => onRent(m)} className={m === now && isActive(c) ? small : `${primary} !min-h-10 !px-3 !text-xs`}>{t("Add rent", "Kiraya jodo", "किराया जोड़ें")}</button> : <span className="text-xs text-muted">{t("see in the app", "app mein dekho", "ऐप में देखें")}</span>}</li>;
      })}</ul>
      {months.length > shown.length ? <button type="button" onClick={() => setAll(true)} className={small}>{t("All months", "Sabhi mahine", "सभी महीने")} ({months.length})</button> : null}
    </div>
  );
}

function RentForm({ c, month, onDone }: { c: Contract; month: string; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const total = daysInMonth(month);
  const amountOf = (v: Record<string, string>): number | null => {
    if ((v.amount ?? "").trim()) return rupeesToPaise(v.amount ?? "");
    const d = Number(v.days); return Number.isInteger(d) && d > 0 && d <= total ? proRate(paise(c), d, month) : null;
  };
  return <ActionForm onDone={onDone} start={{ days: String(daysWorked(c, month, w.today)), mode: "credit" }} label={t("Add rent", "Kiraya jodo", "किराया जोड़ें")}
    fields={[{ k: "days", label: t(`Days it ran (of ${total})`, `Kitne din chali (${total} mein se)`, `कितने दिन चली (${total} में से)`), type: "number" }, { k: "amount", label: t("Another amount (₹)", "Koi aur rakam (₹)", "कोई और रकम (₹)"), type: "money", optional: true }, { k: "mode", label: t("Money", "Paisa", "पैसा"), type: "select", wide: true, options: [["credit", t("On their udhaar, to be paid", "Udhaar mein, abhi lena hai", "उधार में, अभी लेना है")], ["received", t("Received now", "Abhi mil gaya", "अभी मिल गया")]] }, { k: "account", label: word(w.lang, "account"), type: "account", wide: true, show: (v) => v.mode === "received" }]}
    below={(v) => { const a = amountOf(v); return a ? <>{t("Rent", "Kiraya", "किराया")}: <b className="text-lg text-foreground">{rs(a)}</b></> : null; }}
    onSave={async (v) => {
      const amount = amountOf(v); if (!amount || amount <= 0) return t(`Days must be from 1 to ${total}.`, `Din 1 se ${total} ke beech likho.`, `दिन 1 से ${total} के बीच लिखें।`);
      return (await w.addOnce(rentEvent(c, month, amount, v.mode as BillMode, v.account ?? ""), rentDay(c, month, w.today), (n) => uuid5(rentKey(c.id, month, n), RENT_NAMESPACE), (e) => contractOf(tagText(e.tags)) === c.id && monthOf(tagText(e.tags)) === month)) ? null : word(w.lang, "failed");
    }} />;
}

function ContractForm({ contract, all, vehicleId, customer, vehicles, onDone }: { contract: Contract | null; all: readonly Contract[]; vehicleId?: string; customer?: OParty; vehicles: readonly Vehicle[]; onDone: () => void }) {
  const w = useWork(); const t = useSay();
  const taken = (list: readonly Contract[]) => list.filter((c) => isActive(c) && c.id !== contract?.id).map((c) => c.vehicleId);
  const busyNow = taken(all); const free = vehicles.filter((v) => !busyNow.includes(v.id));
  const busy = t("This vehicle already runs monthly with someone. End that first.", "Ye gaadi pehle se kisi ke paas mahine par hai. Pehle wo band karo.", "यह गाड़ी पहले से किसी के पास महीने पर है। पहले उसे बंद करें।"); const wrong = { vehicle: t("Choose the vehicle.", "Gaadi chuno.", "गाड़ी चुनें।"), busy, rate: t("Write the amount for a month.", "Mahine ki rakam likho.", "महीने की रकम लिखें।"), date: t("Choose the date.", "Tareekh chuno.", "तारीख चुनें।"), end: t("The end is before the start.", "Band hone ki tareekh shuru se pehle hai.", "बंद होने की तारीख शुरू से पहले है।") };
  const fields: Field[] = [
    ...(contract || vehicleId ? [] : [{ k: "vehicle", label: word(w.lang, "vehicle"), type: "select" as const, wide: true, options: free.map((v) => [v.id, v.number] as const) }]),
    ...(contract || customer ? [] : [{ k: "who", label: t("With whom is it running?", "Kiske paas chal rahi hai?", "किसके पास चल रही है?"), type: "party" as const, kind: "customer" as const, wide: true }]),
    { k: "rate", label: t("Amount for a month (₹)", "Mahine ki rakam (₹)", "महीने की रकम (₹)"), type: "money", wide: true }, { k: "start", label: t("Running from", "Kab se", "कब से"), type: "date", max: w.today },
    ...(contract ? [{ k: "end", label: t("Ended on", "Kab band hui", "कब बंद हुई"), type: "date" as const, max: w.today, optional: true }] : []),
    { k: "note", label: t("Note, e.g. diesel is theirs", "Note, jaise diesel unka", "नोट, जैसे डीज़ल उनका"), optional: true, wide: true },
  ];
  return <ActionForm fields={fields} onDone={onDone} start={contract ? { rate: contract.monthlyRate, start: contract.startDate, end: contract.endDate, note: contract.note } : { start: w.today }}
    below={contract ? () => t("A changed amount counts for the months not added yet. Leave the end empty while it runs.", "Badli rakam un mahino par lagegi jo abhi nahi jude. Gaadi chal rahi hai to band ki tareekh khaali chhodo.", "बदली रकम उन महीनों पर लगेगी जो अभी नहीं जुड़े। गाड़ी चल रही है तो बंद की तारीख ख़ाली छोड़ें।") : undefined}
    onSave={async (v) => {
      const rate = (v.rate ?? "").replace(/,/g, "").trim(); const start = v.start ?? ""; const note = (v.note ?? "").trim();
      if (contract) {
        const end = v.end ?? ""; const p = editProblem({ monthlyRate: rate, startDate: start, endDate: end }); if (p) return wrong[p];
        if (end === "" && busyNow.includes(contract.vehicleId)) return busy;
        return (await w.change(FILE, (f) => (Array.isArray(f) ? f : []).map((x) => ((x as { id?: unknown } | null)?.id === contract.id ? { ...(x as object), monthlyRate: rate, startDate: start, endDate: end, note } : x)))) ? null : word(w.lang, "failed");
      }
      const truck = vehicleId ?? v.vehicle ?? ""; const p = contractProblem({ vehicleId: truck, monthlyRate: rate, startDate: start }, busyNow); if (p) return wrong[p];
      const id = customer?.id ?? (await partyId(w, v.who ?? "", "customer")); if (!id) return word(w.lang, "failed");
      const made: Contract = { id: recordId(), customerId: id, customerName: customer?.name ?? partyName(w, v.who ?? ""), vehicleId: truck, monthlyRate: rate, startDate: start, endDate: "", note };
      let clash = false;
      // Checked again on the newest copy: the phone may have put this truck on monthly a moment ago.
      const ok = await w.change(FILE, (f) => { const list = Array.isArray(f) ? f : []; clash = taken(parseContracts(list)).includes(truck) && !parseContracts(list).some((c) => c.id === made.id); return clash ? list : [...list, made]; });
      return clash ? busy : ok ? null : word(w.lang, "failed");
    }} />;
}
