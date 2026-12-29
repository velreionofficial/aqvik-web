"use client";

/** The milk round, monthly fees and rent, and crops, written on the website as they are in the app (S111). */
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";

import {
  billDay, billEvent, billEventId, billPeriod, entryWith, fatOf, fatText, fillUsual, khataOf, latestBill, litresText, memberFrom as milkMemberFrom, memberProblem as milkProblem, mlOf, monthsBetween, noneEntry, openBills, roster, rowKey, totalsOf,
  type DairyBill, type DairyDirection, type DairyEntry, type DairyMember, type MemberDraft as MilkDraft, type Shift,
} from "@/lib/app/core/dairy";
import { chargeDay, chargeEvent, chargeKey, feeRows, feesSummary, kindOfPack, memberFrom, memberProblem, monthLabel, parseFees, toCharge, withActive, withCharge, withMember, type FeeMember } from "@/lib/app/core/fees";
import { AREA_UNITS, COST_KINDS, costCategoryOf, creditCostEvent, cropFrom, cropMoney, cropProblem, cropTags, orderCrops, parseCrops, SALE_CATEGORY, saleMath, saleNote, SEASONS, seasonOn, type AreaUnit, type CostKey, type Crop, type Season, type WeightUnit } from "@/lib/app/core/crops";
import { categoryId } from "@/lib/app/categories";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { DAIRY_NAMESPACE, FEE_NAMESPACE, newItem, paiseText, recordId, removeItem, tagText, timeOf, uuid5, withRecord } from "@/lib/app/writes";
import { dayWord, monthWord, word } from "@/lib/app/words";
import { button, primary } from "./details";
import { field } from "./entry";
import { MilkCame } from "./farm";
import { Heading, Open, Panel } from "./home";
import { ActionForm, chipOf, Confirm, isNew, partyId, partyName, rs, Sheet, small, Tiles, useSay, useSheet, useWork, type Field, type Say, type Work } from "./work";

const failed = (w: Work) => word(w.lang, "failed");

/* ================ milk ================ */
type MilkFile = { members: DairyMember[]; bills: DairyBill[]; undone: Record<string, number> };
const milkFile = (raw: unknown): MilkFile => {
  const f = (raw && typeof raw === "object" ? raw : {}) as Partial<MilkFile>;
  return { members: (Array.isArray(f.members) ? f.members : []).filter((m) => m && typeof m.partyId === "string" && typeof m.name === "string"), bills: (Array.isArray(f.bills) ? f.bills : []).filter((b) => b && typeof b.partyId === "string"), undone: f.undone && typeof f.undone === "object" ? f.undone : {} };
};
const milkOf = (w: Work, month: string): DairyEntry[] => { const l = w.file(`dairy-${month}.json`); return (Array.isArray(l) ? (l as DairyEntry[]) : []).filter((e) => e && typeof e.ml === "number" && typeof e.date === "string"); };
const qty = (ml: number, unit?: "kg") => `${litresText(ml)} ${unit === "kg" ? "kg" : "L"}`;
const milkText = (x: { ml: number; grams?: number }) => { const g = x.grams ?? 0; return [x.ml - g > 0 || g === 0 ? qty(x.ml - g) : "", g > 0 ? qty(g, "kg") : ""].filter(Boolean).join(" + "); };

function MilkMemberForm({ member, onDone }: { member: DairyMember | null; onDone: () => void }) {
  const w = useWork(); const t = useSay();
  const unit = (en: string) => en;
  const buffalo = Boolean(member?.second && !member.second.off);
  const fields: Field[] = [
    ...(member ? [{ k: "name", label: t("Name", "Naam", "नाम"), wide: true }] : [{ k: "direction", label: t("Milk is", "Doodh", "दूध"), type: "select" as const, wide: true, options: [["sell", t("Given to a customer", "Customer ko dena hai", "ग्राहक को देना है")], ["buy", t("Taken from a farmer", "Kisan se lena hai", "किसान से लेना है")]] as const },
      { k: "buyer", label: t("Customer", "Customer", "ग्राहक"), type: "party" as const, kind: "customer" as const, show: (v: Record<string, string>) => v.direction !== "buy" }, { k: "farmer", label: t("Farmer", "Kisan", "किसान"), type: "party" as const, kind: "supplier" as const, show: (v: Record<string, string>) => v.direction === "buy" }]),
    { k: "phone", label: t("Phone", "Phone", "फ़ोन"), type: "phone", optional: true },
    { k: "unit", label: t("Measured in", "Naap", "नाप"), type: "select", options: [["litre", t("Litre", "Litre", "लीटर")], ["kg", t("Kilo / pauaa", "Kilo / pauaa", "किलो / पाव")]] },
    { k: "morning", label: t("Every morning", "Roz subah", "रोज़ सुबह"), type: "number", optional: true, hint: unit("1.5, 0.25, 250") }, { k: "evening", label: t("Every evening", "Roz shaam", "रोज़ शाम"), type: "number", optional: true },
    { k: "pricing", label: t("Rate by", "Rate kaise", "रेट कैसे"), type: "select", options: [["litre", t("Litre / kilo", "Litre / kilo", "लीटर / किलो")], ["fat", t("Fat", "Fat", "फ़ैट")]] },
    { k: "rate", label: t("Rate (₹)", "Rate (₹)", "रेट (₹)"), type: "money", show: (v) => v.pricing !== "fat" },
    { k: "fatRate", label: t("Rate per fat (₹)", "Ek fat ka rate (₹)", "एक फ़ैट का रेट (₹)"), type: "money", show: (v) => v.pricing === "fat" }, { k: "usualFat", label: t("Usual fat", "Aam fat", "आम फ़ैट"), type: "number", optional: true, show: (v) => v.pricing === "fat" },
  ];
  const start: Record<string, string> = member ? { name: member.name, phone: member.phone, unit: member.unit ?? "litre", morning: member.morningMl ? litresText(member.morningMl) : "", evening: member.eveningMl ? litresText(member.eveningMl) : "", pricing: member.pricing, rate: member.ratePaise ? paiseText(member.ratePaise) : "", fatRate: member.fatRatePaise ? paiseText(member.fatRatePaise) : "", usualFat: member.usualFatX10 ? fatText(member.usualFatX10) : "" } : { direction: "sell", unit: "litre", pricing: "litre" };
  return <>{buffalo ? <p className="mb-3 text-sm text-muted">{t("Their second milk is changed in the app.", "Inka dusra doodh app mein badlega.", "इनका दूसरा दूध ऐप में बदलेगा।")}</p> : null}<ActionForm fields={fields} start={start} onDone={onDone} onSave={async (v) => {
    const direction = (member?.direction ?? v.direction) as DairyDirection;
    const chosen = direction === "buy" ? v.farmer ?? "" : v.buyer ?? "";
    const name = member ? v.name ?? "" : partyName(w, chosen);
    const d: MilkDraft = { name, phone: v.phone ?? "", direction, pricing: v.pricing === "fat" ? "fat" : "litre", morning: v.morning ?? "", evening: v.evening ?? "", rate: v.rate ?? "", fatRate: v.fatRate ?? "", usualFat: v.usualFat ?? "", unit: v.unit === "kg" ? "kg" : "litre", milk: member?.milk ?? "" };
    const problem = milkProblem(d);
    if (problem) return { name: t("Write the name.", "Naam likho.", "नाम लिखें।"), rate: t("Write the rate.", "Rate likho.", "रेट लिखें।"), fatRate: t("Write the rate for one fat.", "Ek fat ka rate likho.", "एक फ़ैट का रेट लिखें।"), fat: t("Fat is between 2 and 15.", "Fat 2 se 15 ke beech hota hai.", "फ़ैट 2 से 15 के बीच होता है।"), quantity: t("Write the milk as a number.", "Doodh number mein likho.", "दूध संख्या में लिखें।") }[problem];
    let id = member?.partyId ?? "";
    if (!id) {
      const known = await partyId(w, chosen, direction === "buy" ? "supplier" : "customer", d.phone);
      if (!known) return t("Could not add this name.", "Ye naam nahi juda.", "यह नाम नहीं जुड़ा।");
      id = known;
    }
    const ok = await w.change("dairy-members.json", (f) => {
      const file = milkFile(f); const old = file.members.find((m) => m.partyId === id);
      const next = { ...milkMemberFrom(d, id, old), ...(old?.second ? { second: old.second, ...(old.milk ? { milk: old.milk } : {}) } : {}) };
      return { ...((f as object) ?? {}), ...file, members: old ? file.members.map((m) => (m.partyId === id ? next : m)) : [...file.members, next] };
    });
    return ok ? null : failed(w);
  }} /></>;
}

export function MilkPage({ title }: { title: string }) {
  const w = useWork(); const t = useSay();
  const [date, setDate] = useState(w.today); const [shift, setShift] = useState<Shift>(new Date().getHours() < 14 ? "morning" : "evening"); const [direction, setDirection] = useState<DairyDirection>("sell");
  const [typed, setTyped] = useState<Record<string, string>>({}); const [fats, setFats] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const { sheet, show, close } = useSheet<"add" | { edit: DairyMember } | { bill: DairyMember | "all" } | { undo: DairyBill; name: string }>();
  const file = milkFile(w.file("dairy-members.json"));
  const month = milkOf(w, date.slice(0, 7));
  const rows = roster(file.members, month, file.bills, date, shift, direction);
  const upTo = billDay(new Date());
  const year = useMemo(() => monthsBetween(`${Number(upTo.slice(0, 4)) - 1}${upTo.slice(4)}`, upTo).flatMap((m) => milkOf(w, m)), [w, upTo]);
  const open = openBills(file.members, year, file.bills, direction, upTo);
  const written = rows.flatMap((r) => (r.entry ? [r.entry] : [])); const today = totalsOf(written);
  const dirty = Object.keys(typed).length + Object.keys(fats).length > 0;
  const clear = () => { setTyped({}); setFats({}); setMsg(null); };

  async function write(changed: DairyEntry[], gone: string[]) {
    setBusy(true); setMsg(null);
    try {
      const ids = new Set([...gone, ...changed.map((e) => e.id)]);
      const same = (a: DairyEntry, b: DairyEntry) => a.partyId === b.partyId && a.date === b.date && a.shift === b.shift && Boolean(a.second) === Boolean(b.second);
      // If the phone wrote the same person's milk meanwhile, one of the two is kept, never both.
      const ok = await w.change(`dairy-${date.slice(0, 7)}.json`, (f) => [...(Array.isArray(f) ? (f as DairyEntry[]) : []).filter((e) => !ids.has(e?.id) && !changed.some((c) => e && same(e, c))), ...changed]);
      if (ok) { setTyped({}); setFats({}); w.reload(); }
      setMsg({ ok, text: ok ? t("Milk saved.", "Doodh likh gaya.", "दूध लिख गया।") : failed(w) });
    } catch { setMsg({ ok: false, text: word(w.lang, "offline") }); } finally { setBusy(false); }
  }
  function saveRound() {
    const changed: DairyEntry[] = []; const gone: string[] = [];
    for (const r of rows) {
      const key = rowKey(r);
      if (r.locked || !(key in typed || key in fats)) continue;
      const ml = key in typed ? mlOf(typed[key] ?? "", direction === "sell") : r.entry?.ml ?? 0;
      const fat = r.member.pricing === "fat" ? (key in fats ? fatOf(fats[key] ?? "") : r.entry?.fatX10 || r.member.usualFatX10 || null) : 0;
      if (ml === null) { setMsg({ ok: false, text: `${r.member.name}: ${t("write the milk as a number", "doodh number mein likho", "दूध संख्या में लिखें")}` }); return; }
      if (ml > 0 && fat === null) { setMsg({ ok: false, text: `${r.member.name}: ${t("write the fat", "fat likho", "फ़ैट लिखें")}` }); return; }
      // "0" is written down as "took none": only then is it known that they were asked.
      if (ml === 0 && (typed[key] ?? "").trim() !== "") { changed.push(noneEntry(r.member, r.entry, date, shift, recordId, r.second)); continue; }
      const entry = entryWith(r.member, r.entry, date, shift, ml, fat ?? 0, recordId, r.second);
      if (entry) changed.push(entry); else if (r.entry) gone.push(r.entry.id);
    }
    if (changed.length + gone.length > 0) void write(changed, gone); else clear();
  }
  async function bill(who: DairyMember | "all"): Promise<string | null> {
    for (const o of open.filter((x) => who === "all" || x.member.partyId === who.partyId)) {
      const period = billPeriod(year, file.bills, o.member.partyId, upTo); const totals = totalsOf(period?.entries ?? []);
      if (!period || totals.amountPaise <= 0) continue;
      let member = file.members.find((m) => m.partyId === o.member.partyId) ?? o.member;
      if (!khataOf(member)) {
        const khataId = await w.addParty(member.name, member.phone, member.direction === "buy" ? "supplier" : "customer");
        if (!khataId) return `${member.name}: ${failed(w)}`;
        member = { ...member, khataId };
      }
      const id = await uuid5(billEventId(member.partyId, period.from, file.undone[member.partyId] ?? 0), DAIRY_NAMESPACE);
      const before = w.entries.find((e) => e.id === id);
      if (before && before.amount !== totals.amountPaise) return `${member.name}: ${t("finish this bill in the app.", "ye bill app mein poora karo.", "यह बिल ऐप में पूरा करें।")}`;
      const now = new Date().toISOString();
      if (!(await w.push([newItem({ id, ...billEvent(member, period.from, period.to, totals) }, { profile: w.profile, id, at: now, now })]))) return `${member.name}: ${failed(w)}`;
      const made: DairyBill = { id: recordId(), partyId: member.partyId, from: period.from, to: period.to, ml: totals.ml, ...(totals.grams ? { grams: totals.grams } : {}), amountPaise: totals.amountPaise, postedAt: now, eventId: id };
      const kept = member.khataId;
      const ok = await w.change("dairy-members.json", (f) => { const x = milkFile(f); return { ...((f as object) ?? {}), ...x, members: kept === undefined ? x.members : x.members.map((m) => (m.partyId === made.partyId ? { ...m, khataId: kept } : m)), bills: x.bills.some((b) => b.eventId === id) ? x.bills : [...x.bills, made] }; });
      if (!ok) return `${member.name}: ${t("the money is written, but the bill was not closed. Press again.", "paisa likh gaya, par bill band nahi hua. Phir se dabao.", "पैसा लिख गया, पर बिल बंद नहीं हुआ। फिर से दबाएँ।")}`;
    }
    return null;
  }
  async function undo(b: DairyBill): Promise<string | null> {
    const entry = w.entries.find((e) => e.id === b.eventId);
    if (!b.eventId || !entry) return t("This bill can be taken back only in the app.", "Ye bill sirf app se wapas hoga.", "यह बिल सिर्फ़ ऐप से वापस होगा।");
    if (!(await w.push([removeItem(entry, new Date().toISOString())]))) return failed(w);
    return (await w.change("dairy-members.json", (f) => { const x = milkFile(f); return x.bills.some((y) => y.id === b.id) ? { ...((f as object) ?? {}), ...x, bills: x.bills.filter((y) => y.id !== b.id), undone: { ...x.undone, [b.partyId]: (x.undone[b.partyId] ?? 0) + 1 } } : f; })) ? null : failed(w);
  }
  const buys = file.members.some((m) => m.direction === "buy");
  const members = file.members.filter((m) => m.direction === direction).sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  return (
    <div className="grid gap-4 lg:gap-5">
      <Heading title={title} action={<button type="button" onClick={() => show("add")} className={primary}><Plus aria-hidden="true" className="size-4" />{t("Add a person", "Naya naam", "नया नाम")}</button>} />
      <div className="flex flex-wrap items-center gap-2">
        {buys ? ([["sell", t("Sold", "Becha", "बेचा")], ["buy", t("Bought", "Kharida", "ख़रीदा")]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={direction === k} onClick={() => { clear(); setDirection(k); }} className={chipOf(direction === k)}>{l}</button>) : null}
        <input type="date" value={date} max={w.today} aria-label={t("Day", "Din", "दिन")} onChange={(e) => { if (e.target.value) { clear(); setDate(e.target.value); } }} className={`${field} !w-auto`} />
        {([["morning", t("Morning", "Subah", "सुबह")], ["evening", t("Evening", "Shaam", "शाम")]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={shift === k} onClick={() => { clear(); setShift(k); }} className={chipOf(shift === k)}>{l}</button>)}
      </div>
      <Panel title={`${dayWord(w.lang, date)}: ${milkText(today)}, ${rs(today.amountPaise)}`} action={rows.some((r) => !r.entry && !r.locked && r.usualMl > 0) ? <button type="button" disabled={busy} onClick={() => void write(fillUsual(rows, date, shift, recordId), [])} className={small}>{t("Everyone got the usual", "Sabko roz jitna", "सबको रोज़ जितना")}</button> : undefined}>
        {rows.length === 0 ? <p className="py-3 text-sm text-muted">{t("Nobody on the round yet. Add the first person.", "Abhi koi naam nahi. Pehla naam jodo.", "अभी कोई नाम नहीं। पहला नाम जोड़ें।")}</p> : <ul>{rows.map((r) => {
          const key = rowKey(r);
          return (
            <li key={key} className="flex flex-wrap items-center gap-3 border-t border-hairline py-2.5 text-sm first:border-0">
              <span className="min-w-0 flex-1 basis-32"><Open kind="person" id={khataOf(r.member)}>{r.member.name}</Open><span className="block text-xs text-muted">{[r.member.milk ? t(r.member.milk === "cow" ? "Cow" : "Buffalo", r.member.milk === "cow" ? "Gaay" : "Bhains", r.member.milk === "cow" ? "गाय" : "भैंस") : "", r.usualMl > 0 ? `${t("usual", "roz", "रोज़")} ${qty(r.usualMl, r.member.unit)}` : "", r.entry ? rs(r.entry.amountPaise) : ""].filter(Boolean).join(" · ")}</span></span>
              {r.locked ? <span className="text-muted">{r.entry ? qty(r.entry.ml, r.entry.unit) : "-"} · {t("billed", "bill ho gaya", "बिल हो गया")}</span> : <span className="flex items-center gap-2">
                {r.member.pricing === "fat" ? <input value={fats[key] ?? (r.entry?.fatX10 ? fatText(r.entry.fatX10) : r.member.usualFatX10 ? fatText(r.member.usualFatX10) : "")} onChange={(e) => setFats({ ...fats, [key]: e.target.value })} aria-label={`${r.member.name} fat`} placeholder="Fat" inputMode="decimal" className={`${field} !w-16 text-center`} /> : null}
                <input value={typed[key] ?? (r.entry ? litresText(r.entry.ml) : "")} onChange={(e) => setTyped({ ...typed, [key]: e.target.value })} aria-label={`${r.member.name} ${r.member.unit === "kg" ? "kg" : "litre"}`} placeholder="0" inputMode="decimal" className={`${field} !w-20 text-center`} /><span className="w-5 text-xs text-muted">{r.member.unit === "kg" ? "kg" : "L"}</span></span>}
            </li>
          );
        })}</ul>}
        {msg ? <p role={msg.ok ? "status" : "alert"} className={`mt-3 text-sm ${msg.ok ? "text-emerald-400" : "text-red-400"}`}>{msg.text}</p> : null}
        {rows.length > 0 ? <button type="button" disabled={busy || !dirty} onClick={saveRound} className={`${primary} mt-3 w-full sm:w-auto`}>{busy ? word(w.lang, "saving") : t("Save milk", "Doodh save karo", "दूध सेव करें")}</button> : null}
      </Panel>
      {direction === "sell" ? <MilkCame key={`${date}-${shift}`} date={date} shift={shift} /> : null}
      <Panel title={t("Not billed yet", "Bill banana baaki", "बिल बनाना बाकी")} action={open.length > 1 ? <button type="button" onClick={() => show({ bill: "all" })} className={small}>{t("Bill everyone", "Sabka bill banao", "सबका बिल बनाएँ")}</button> : undefined}>
        {open.length === 0 ? <p className="py-3 text-sm text-muted">{t(`Nothing to bill up to ${dayWord("en", upTo)}.`, `${dayWord("hn", upTo)} tak kuch baaki nahi.`, `${dayWord("hi", upTo)} तक कुछ बाकी नहीं।`)}</p> : <ul>{open.map((o) => <li key={o.member.partyId} className="flex items-center gap-3 border-t border-hairline py-2 text-sm first:border-0"><span className="min-w-0 flex-1">{o.member.name}<span className="block text-xs text-muted">{dayWord(w.lang, o.from)} - {dayWord(w.lang, o.to)} · {milkText(o.totals)}</span></span><span className="tabular-nums">{rs(o.totals.amountPaise)}</span><button type="button" onClick={() => show({ bill: o.member })} className={small}>{t("Bill", "Bill banao", "बिल बनाएँ")}</button></li>)}</ul>}
      </Panel>
      <Panel title={`${t("People", "Log", "लोग")} (${members.length})`}><ul>{members.map((m) => {
        const last = latestBill(file.bills, m.partyId);
        return <li key={m.partyId} className="flex flex-wrap items-center gap-2 border-t border-hairline py-2 text-sm first:border-0"><span className={`min-w-0 flex-1 basis-40 ${m.active ? "" : "text-muted"}`}><Open kind="person" id={khataOf(m)}>{m.name}</Open><span className="block text-xs text-muted">{[m.pricing === "fat" ? `${t("Fat", "Fat", "फ़ैट")} ₹${paiseText(m.fatRatePaise)}` : `₹${paiseText(m.ratePaise)} / ${m.unit === "kg" ? "kg" : "L"}`, m.active ? "" : t("stopped", "band", "बंद"), last ? `${t("last bill", "aakhri bill", "आख़िरी बिल")} ${dayWord(w.lang, last.to)} ${rs(last.amountPaise)}` : ""].filter(Boolean).join(" · ")}</span></span>
          {last?.eventId ? <button type="button" onClick={() => show({ undo: last, name: m.name })} className={`${small} text-muted`}>{t("Undo bill", "Bill wapas lo", "बिल वापस लें")}</button> : null}
          <button type="button" onClick={() => show({ edit: m })} className={small}>{t("Edit", "Badlo", "बदलें")}</button>
          <button type="button" onClick={() => void w.change("dairy-members.json", (f) => withRecord(f, "members", m.partyId, (r) => ({ ...r, active: !m.active }), "partyId")).then((ok) => { if (ok) w.reload(); })} className={`${small} text-muted`}>{m.active ? t("Stop", "Band karo", "बंद करें") : t("Start again", "Phir chalu", "फिर चालू")}</button></li>;
      })}</ul></Panel>
      {sheet === "add" ? <Sheet title={t("Add a person", "Naya naam", "नया नाम")} onClose={close}><MilkMemberForm member={null} onDone={close} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "edit" in sheet ? <Sheet title={sheet.edit.name} onClose={close}><MilkMemberForm member={sheet.edit} onDone={close} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "bill" in sheet ? <Sheet title={sheet.bill === "all" ? t("Bill everyone", "Sabka bill", "सबका बिल") : sheet.bill.name} onClose={close}><ActionForm fields={[]} label={t("Make the bill", "Bill banao", "बिल बनाएँ")} onSave={() => bill(sheet.bill)} onDone={close} below={() => { const mine = open.filter((o) => sheet.bill === "all" || o.member.partyId === (sheet.bill as DairyMember).partyId); return `${mine.length} ${t("bill(s)", "bill", "बिल")}, ${rs(mine.reduce((s, o) => s + o.totals.amountPaise, 0))}. ${t(`Milk up to ${dayWord("en", upTo)} goes on their udhaar and those days are closed.`, `${dayWord("hn", upTo)} tak ka doodh unke udhaar mein jayega aur wo din band ho jayenge.`, `${dayWord("hi", upTo)} तक का दूध उनके उधार में जाएगा और वे दिन बंद हो जाएँगे।`)}`; }} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "undo" in sheet ? <Sheet title={sheet.name} onClose={close}><Confirm text={t(`The bill of ${formatRupees(sheet.undo.amountPaise)} leaves the udhaar and its days open again.`, `${formatRupees(sheet.undo.amountPaise)} ka bill udhaar se hatega aur uske din phir khul jayenge.`, `${formatRupees(sheet.undo.amountPaise)} का बिल उधार से हटेगा और उसके दिन फिर खुल जाएँगे।`)} label={t("Undo bill", "Bill wapas lo", "बिल वापस लें")} onYes={() => undo(sheet.undo)} onDone={close} /></Sheet> : null}
    </div>
  );
}

/* ================ fees and rent ================ */
const feeWords = (t: Say, pack: string) => (pack === "rental" ? { who: t("Tenant", "Kirayedar", "किराएदार"), many: t("Tenants", "Kirayedar", "किराएदार"), fee: t("Monthly rent (₹)", "Mahine ka kiraya (₹)", "महीने का किराया (₹)"), label: t("Room / flat", "Kamra / flat", "कमरा / फ़्लैट"), charge: t("Charge this month's rent", "Is mahine ka kiraya lagao", "इस महीने का किराया लगाएँ") }
  : { who: pack === "coaching" ? t("Student", "Student", "छात्र") : t("Member", "Member", "सदस्य"), many: pack === "coaching" ? t("Students", "Students", "छात्र") : t("Members", "Members", "सदस्य"), fee: t("Monthly fee (₹)", "Mahine ki fees (₹)", "महीने की फ़ीस (₹)"), label: pack === "coaching" ? t("Batch", "Batch", "बैच") : t("Plan", "Plan", "प्लान"), charge: t("Charge this month's fees", "Is mahine ki fees lagao", "इस महीने की फ़ीस लगाएँ") });

export function FeesPage({ title }: { title: string }) {
  const w = useWork(); const t = useSay(); const words = feeWords(t, w.profile.packId);
  const { sheet, show, close } = useSheet<"add" | "charge" | { edit: FeeMember }>();
  const [month, setMonth] = useState(w.today.slice(0, 7));
  const file = parseFees(w.file("fees.json")); const pending = Object.fromEntries(w.people.map((p) => [p.id, p.netPaise ?? 0]));
  const rows = feeRows(file, pending, month); const sum = feesSummary(file, rows, month); const due = toCharge(file, month);
  const state = { due: t("to pay", "lena baaki", "लेना बाकी"), clear: t("paid", "chuka diya", "चुका दिया"), notCharged: t("not charged", "abhi nahi lagaya", "अभी नहीं लगाया"), stopped: t("stopped", "band", "बंद") };
  const form = (m: FeeMember | null) => <ActionForm onDone={close} start={m ? { name: m.name, phone: m.phone ?? "", fee: paiseText(m.feePaise), label: m.label ?? "", since: m.since } : { since: w.today.slice(0, 7) }}
    fields={[m ? { k: "name", label: t("Name", "Naam", "नाम"), wide: true } : { k: "who", label: words.who, type: "party", kind: "customer" }, { k: "phone", label: t("Phone", "Phone", "फ़ोन"), type: "phone", optional: true }, { k: "fee", label: words.fee, type: "money" }, { k: "label", label: words.label, optional: true }, { k: "since", label: t("From month", "Kis mahine se", "किस महीने से"), type: "month" }]}
    onSave={async (v) => {
      const d = { name: m ? v.name ?? "" : partyName(w, v.who ?? ""), phone: v.phone ?? "", fee: v.fee ?? "", label: v.label ?? "", since: v.since ?? "" };
      const problem = memberProblem(d);
      if (problem) return { name: t("Write the name.", "Naam likho.", "नाम लिखें।"), fee: t("Write the amount.", "Paisa likho.", "पैसा लिखें।"), since: t("Choose the month.", "Mahina chuno.", "महीना चुनें।") }[problem];
      if (!m && !isNew(v.who) && file.members.some((x) => x.partyId === v.who)) return t("They are already on the list.", "Ye pehle se list mein hain.", "ये पहले से सूची में हैं।");
      const id = m?.partyId ?? (await partyId(w, v.who ?? "", "customer", d.phone));
      if (!id) return t("Could not add this name.", "Ye naam nahi juda.", "यह नाम नहीं जुड़ा।");
      return (await w.change("fees.json", (f) => { const x = parseFees(f); return withMember(x, memberFrom(d, id, new Date().toISOString(), x.members.find((y) => y.partyId === id))); })) ? null : failed(w);
    }} />;
  async function charge(): Promise<string | null> {
    const now = new Date().toISOString(); const kind = kindOfPack(w.profile.packId); const at = timeOf(chargeDay(month, w.today), w.today, now);
    const items = await Promise.all(due.map(async (m) => newItem({ id: await uuid5(chargeKey(m.partyId, month), FEE_NAMESPACE), ...chargeEvent(m, month, kind) }, { profile: w.profile, id: "", at, now })));
    // The same person and month always make the same entry, so a second press or a second phone never charges twice.
    for (let i = 0; i < items.length; i += 50) if (!(await w.push(items.slice(i, i + 50)))) return failed(w);
    return (await w.change("fees.json", (f) => due.reduce((x, m) => withCharge(x, m, month, now), parseFees(f)))) ? null : failed(w);
  }
  return (
    <div className="grid gap-4 lg:gap-5">
      <Heading title={title} action={<button type="button" onClick={() => show("add")} className={primary}><Plus aria-hidden="true" className="size-4" />{t("Add", "Jodo", "जोड़ें")} {words.who}</button>} />
      <Tiles list={[[t("To come", "Lena baaki", "लेना बाकी"), rs(sum.duePaise)], [`${monthWord(w.lang, month)}: ${t("charged", "lagaya", "लगाया")}`, rs(sum.chargedPaise)], [t("A full month", "Poora mahina", "पूरा महीना"), rs(sum.monthlyPaise)], [words.many, String(sum.members)]]} />
      <div className="flex flex-wrap items-center gap-2"><input type="month" value={month} max={w.today.slice(0, 7)} aria-label={t("Month", "Mahina", "महीना")} onChange={(e) => { if (e.target.value) setMonth(e.target.value); }} className={`${field} !w-auto`} />
        {due.length > 0 ? <button type="button" onClick={() => show("charge")} className={button}>{month === w.today.slice(0, 7) ? words.charge : t(`Charge ${monthLabel(month)}`, `${monthLabel(month)} lagao`, `${monthLabel(month)} लगाएँ`)} ({due.length})</button> : <p className="text-sm text-muted">{file.members.length > 0 ? t("This month is charged for everyone.", "Is mahine sabka lag gaya.", "इस महीने सबका लग गया।") : ""}</p>}</div>
      <Panel>{rows.length === 0 ? <p className="py-3 text-sm text-muted">{t("Nobody yet. Add the first one.", "Abhi koi nahi. Pehla naam jodo.", "अभी कोई नहीं। पहला नाम जोड़ें।")}</p> : <ul>{rows.map((r) => (
        <li key={r.member.partyId} className="flex flex-wrap items-center gap-2 border-t border-hairline py-2.5 text-sm first:border-0"><span className="min-w-0 flex-1 basis-40"><Open kind="person" id={r.member.partyId}>{r.member.name}</Open><span className="block text-xs text-muted">{[r.member.label, rs(r.member.feePaise), state[r.state]].filter(Boolean).join(" · ")}</span></span>
          {r.pendingPaise > 0 ? <><span className="font-medium tabular-nums text-warning">{rs(r.pendingPaise)}</span><button type="button" onClick={() => w.write({ kind: "back", partyId: r.member.partyId, amount: paiseText(r.pendingPaise) })} className={small}>{word(w.lang, "received")}</button></> : null}
          <button type="button" onClick={() => show({ edit: r.member })} className={small}>{t("Edit", "Badlo", "बदलें")}</button>
          <button type="button" onClick={() => void w.change("fees.json", (f) => withActive(parseFees(f), r.member.partyId, !r.member.active, new Date().toISOString())).then((ok) => { if (ok) w.reload(); })} className={`${small} text-muted`}>{r.member.active ? t("Stop", "Band karo", "बंद करें") : t("Start again", "Phir chalu", "फिर चालू")}</button></li>
      ))}</ul>}</Panel>
      {sheet === "add" ? <Sheet title={`${t("Add", "Jodo", "जोड़ें")} ${words.who}`} onClose={close}>{form(null)}</Sheet> : null}
      {sheet && typeof sheet === "object" ? <Sheet title={sheet.edit.name} onClose={close}>{form(sheet.edit)}</Sheet> : null}
      {sheet === "charge" ? <Sheet title={monthLabel(month)} onClose={close}><ActionForm fields={[]} label={words.charge} onSave={charge} onDone={close} below={() => t(`${due.length} people, ${formatRupees(due.reduce((s, m) => s + m.feePaise, 0))} goes on their udhaar.`, `${due.length} log, ${formatRupees(due.reduce((s, m) => s + m.feePaise, 0))} unke udhaar mein jayega.`, `${due.length} लोग, ${formatRupees(due.reduce((s, m) => s + m.feePaise, 0))} उनके उधार में जाएगा।`)} /></Sheet> : null}
    </div>
  );
}

/* ================ crops ================ */
const seasonWord = (t: Say, s: Season) => ({ kharif: t("Kharif", "Kharif", "ख़रीफ़"), rabi: t("Rabi", "Rabi", "रबी"), zaid: t("Zaid", "Zaid", "ज़ायद"), year: t("Whole year", "Poora saal", "पूरा साल") })[s];
const areaWord = (t: Say, a: AreaUnit) => ({ bigha: t("Bigha", "Bigha", "बीघा"), acre: t("Acre", "Acre", "एकड़"), katha: t("Katha", "Katha", "कट्ठा"), hectare: t("Hectare", "Hectare", "हेक्टेयर") })[a];
const COST_WORD: Record<CostKey, [string, string, string]> = { seeds: ["Seeds", "Beej", "बीज"], fertiliser: ["Fertiliser", "Khaad", "खाद"], pesticide: ["Pesticide", "Keetnashak", "कीटनाशक"], labour: ["Labour", "Mazdoori", "मज़दूरी"], water: ["Water and diesel", "Paani aur diesel", "पानी और डीज़ल"], tractor: ["Tractor hire", "Tractor ka kiraya", "ट्रैक्टर का किराया"], rent: ["Land rent", "Zameen ka kiraya", "ज़मीन का किराया"], mandi: ["Mandi and transport", "Mandi ka bhaada", "मंडी का भाड़ा"] };
export const cropRows = (w: Work) => w.entries.map((e) => ({ type: e.type, amount: e.amount, accountId: e.accountId ?? null, tags: tagText(e.tags) }));

function CropForm({ crop, onDone }: { crop: Crop | null; onDone: () => void }) {
  const w = useWork(); const t = useSay();
  return <ActionForm onDone={onDone} start={crop ? { name: crop.name, season: crop.season, area: crop.area, unit: crop.areaUnit } : { season: seasonOn(w.today), unit: "bigha" }}
    fields={[{ k: "name", label: t("Crop", "Fasal", "फ़सल"), wide: true }, { k: "season", label: t("Season", "Season", "मौसम"), type: "select", options: SEASONS.map((s) => [s, seasonWord(t, s)] as const), wide: true }, { k: "area", label: t("Land", "Zameen", "ज़मीन"), type: "number", optional: true }, { k: "unit", label: t("Unit", "Naap", "नाप"), type: "select", options: AREA_UNITS.map((a) => [a, areaWord(t, a)] as const) }]}
    onSave={async (v) => {
      const d = { name: v.name ?? "", season: v.season as Season, area: v.area ?? "", areaUnit: v.unit as AreaUnit };
      const problem = cropProblem(d);
      if (problem) return problem === "name" ? t("Write the crop.", "Fasal likho.", "फ़सल लिखें।") : t("Write the land as a number.", "Zameen number mein likho.", "ज़मीन संख्या में लिखें।");
      const id = crop?.id ?? recordId();
      return (await w.change("crops.json", (f) => { const all = parseCrops(f); const old = all.find((c) => c.id === id); const next = cropFrom(d, id, new Date().toISOString(), Number(w.today.slice(0, 4)), old); return { ...((f as object) ?? {}), crops: old ? all.map((c) => (c.id === id ? next : c)) : [...all, next] }; })) ? null : failed(w);
    }} />;
}
export function CropsPage({ title }: { title: string }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"add">();
  const rows = cropRows(w); const crops = orderCrops(parseCrops(w.file("crops.json"))).map((c) => ({ c, m: cropMoney(c.id, rows) }));
  const sum = crops.reduce((s, x) => ({ sold: s.sold + x.m.soldPaise, cost: s.cost + x.m.costPaise }), { sold: 0, cost: 0 });
  return (
    <div className="grid gap-4 lg:gap-5">
      <Heading title={title} action={<button type="button" onClick={() => show("add")} className={primary}><Plus aria-hidden="true" className="size-4" />{t("Add a crop", "Fasal jodo", "फ़सल जोड़ें")}</button>} />
      <Tiles list={[[t("Sold", "Becha", "बेचा"), rs(sum.sold)], [t("Cost", "Laagat", "लागत"), rs(sum.cost)], [sum.sold < sum.cost ? word(w.lang, "loss") : word(w.lang, "profit"), rs(Math.abs(sum.sold - sum.cost))], [t("Crops", "Fasal", "फ़सल"), String(crops.length)]]} />
      <Panel>{crops.length === 0 ? <p className="py-3 text-sm text-muted">{t("No crop yet. Add what you have sown.", "Abhi koi fasal nahi. Jo boya hai use jodo.", "अभी कोई फ़सल नहीं। जो बोया है उसे जोड़ें।")}</p> : <ul>{crops.map(({ c, m }) => (
        <li key={c.id} className="flex items-center gap-3 border-t border-hairline py-2.5 text-sm first:border-0"><span className="min-w-0 flex-1"><Open kind="crop" id={c.id}>{c.name}</Open><span className="block text-xs text-muted">{[seasonWord(t, c.season), String(c.year), c.area ? `${c.area} ${areaWord(t, c.areaUnit)}` : "", c.status === "done" ? t("finished", "poori", "पूरी") : ""].filter(Boolean).join(" · ")}</span></span><span className="text-right tabular-nums"><span className="block text-xs text-muted">{t("cost", "laagat", "लागत")} {rs(m.costPaise)}</span>{t("sold", "becha", "बेचा")} {rs(m.soldPaise)}</span></li>
      ))}</ul>}</Panel>
      {sheet ? <Sheet title={t("Add a crop", "Fasal jodo", "फ़सल जोड़ें")} onClose={close}><CropForm crop={null} onDone={close} /></Sheet> : null}
    </div>
  );
}
export function CropActions({ crop }: { crop: Crop }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"cost" | "sale" | "edit">();
  const how: Field = { k: "how", label: t("Money", "Paisa", "पैसा"), type: "select", wide: true, options: [["cash", t("Paid now", "Abhi diya", "अभी दिया")], ["udhaar", t("On udhaar", "Udhaar par", "उधार पर")]] };
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => show("cost")} className={primary}>{t("Add cost", "Kharch likho", "ख़र्च लिखें")}</button><button type="button" onClick={() => show("sale")} className={button}>{t("Mandi sale", "Mandi mein becha", "मंडी में बेचा")}</button>
      <button type="button" onClick={() => show("edit")} className={button}>{t("Edit", "Badlo", "बदलें")}</button>
      <button type="button" onClick={() => void w.change("crops.json", (f) => withRecord(f, "crops", crop.id, (r) => ({ ...r, status: crop.status === "done" ? "growing" : "done", updatedAt: new Date().toISOString() }))).then((ok) => { if (ok) w.reload(); })} className={button}>{crop.status === "done" ? t("Open again", "Phir kholo", "फिर खोलें") : t("Crop finished", "Fasal poori", "फ़सल पूरी")}</button>
      {sheet === "edit" ? <Sheet title={crop.name} onClose={close}><CropForm crop={crop} onDone={close} /></Sheet> : null}
      {sheet === "cost" ? <Sheet title={`${t("Cost", "Kharch", "ख़र्च")}: ${crop.name}`} onClose={close}><ActionForm onDone={close} start={{ date: w.today }}
        fields={[{ k: "kind", label: t("What for?", "Kis liye?", "किस लिए?"), type: "select", wide: true, options: COST_KINDS.map((k) => [k.key, t(...COST_WORD[k.key])] as const) }, { k: "amount", label: t("Amount (₹)", "Kitna (₹)", "कितना (₹)"), type: "money" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today }, how, { k: "account", label: word(w.lang, "account"), type: "account", wide: true, show: (v) => v.how !== "udhaar" }, { k: "dealer", label: t("Shop / dealer", "Dukandar", "दुकानदार"), type: "party", kind: "supplier", show: (v) => v.how === "udhaar" }]}
        onSave={async (v) => {
          const amount = rupeesToPaise(v.amount ?? ""); if (!amount) return word(w.lang, "pAmount");
          const key = v.kind as CostKey;
          if (v.how === "udhaar") { const id = await partyId(w, v.dealer ?? "", "supplier"); if (!id) return failed(w); return (await w.add(creditCostEvent(crop, key, amount, id), v.date)) ? null : failed(w); }
          return (await w.add({ type: "expense", amount, accountId: v.account, categoryId: categoryId("expense", costCategoryOf(key)), note: crop.name, tags: cropTags(crop.id) }, v.date)) ? null : failed(w);
        }} /></Sheet> : null}
      {sheet === "sale" ? <Sheet title={`${t("Sale", "Bikri", "बिक्री")}: ${crop.name}`} onClose={close}><ActionForm onDone={close} start={{ date: w.today, unit: "quintal" }}
        fields={[{ k: "weight", label: t("Weight", "Wajan", "वज़न"), type: "number" }, { k: "unit", label: t("Unit", "Naap", "नाप"), type: "select", options: [["quintal", t("Quintal", "Quintal", "क्विंटल")], ["kg", "kg"]] }, { k: "rate", label: t("Rate (₹)", "Rate (₹)", "रेट (₹)"), type: "money" }, { k: "cut", label: t("Mandi cut (₹)", "Mandi ka kaat (₹)", "मंडी की कटौती (₹)"), type: "money", optional: true }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today }, { ...how, wide: false, options: [["cash", t("Received", "Mil gaya", "मिल गया")], ["udhaar", t("Buyer will pay later", "Baad mein milega", "बाद में मिलेगा")]] }, { k: "account", label: word(w.lang, "account"), type: "account", wide: true, show: (v) => v.how !== "udhaar" }, { k: "buyer", label: t("Buyer", "Kharidar", "ख़रीदार"), type: "party", kind: "customer", show: (v) => v.how === "udhaar" }]}
        below={(v) => { const m = saleMath({ weight: v.weight ?? "", unit: v.unit as WeightUnit, rate: v.rate ?? "", cut: v.cut ?? "" }); return "problem" in m ? null : <>{t("You get", "Aapko mila", "आपको मिला")} <b className="text-foreground">{rs(m.netPaise)}</b></>; }}
        onSave={async (v) => {
          const m = saleMath({ weight: v.weight ?? "", unit: v.unit as WeightUnit, rate: v.rate ?? "", cut: v.cut ?? "" });
          if ("problem" in m) return { weight: t("Write the weight.", "Wajan likho.", "वज़न लिखें।"), rate: t("Write the rate.", "Rate likho.", "रेट लिखें।"), cut: t("Write the cut as a number.", "Kaat number mein likho.", "कटौती संख्या में लिखें।"), cutTooBig: t("The cut is more than the sale.", "Kaat bikri se zyada hai.", "कटौती बिक्री से ज़्यादा है।") }[m.problem];
          if (v.how === "udhaar") { const id = await partyId(w, v.buyer ?? "", "customer"); if (!id) return failed(w); return (await w.add({ type: "lend", amount: m.netPaise, borrowLendId: id, note: saleNote(crop.name, m), tags: [...cropTags(crop.id), `cust:${id}`] }, v.date)) ? null : failed(w); }
          return (await w.add({ type: "income", amount: m.netPaise, accountId: v.account, categoryId: categoryId("income", SALE_CATEGORY), note: saleNote(crop.name, m), tags: cropTags(crop.id) }, v.date)) ? null : failed(w);
        }} /></Sheet> : null}
    </div>
  );
}
