"use client";

/** Staff (S114): who they are and which truck they run, today's attendance, what they were paid and what is still due, in one place. */
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";

import { monthPay, parseMarks, withMarkIn, type Mark } from "@/lib/app/attendance";
import { newTerms, type SalaryDue } from "@/lib/app/core/salary";
import { staffSummary, type StaffAction } from "@/lib/app/core/staff";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { dueOf } from "@/lib/app/staffTags";
import { staffEvent, tagText } from "@/lib/app/writes";
import { dayWord, monthWord, word } from "@/lib/app/words";
import { button, primary } from "./details";
import { field } from "./entry";
import { Open, Panel } from "./home";
import { ActionForm, Confirm, hasAllSince, rs, Sheet, small, Tiles, useSay, useSheet, useWork, type Field, type StaffRow } from "./work";

const ROLES = [["driver", "Driver", "Driver", "ड्राइवर"], ["khalasi", "Helper (khalasi)", "Khalasi", "खलासी"], ["other", "Other", "Aur", "और"]] as const;

/** What is due to one person. Null when it cannot be known here: no start day, or older entries are not on this page. */
function useDue(): (s: StaffRow) => SalaryDue | null {
  const w = useWork(); const marks = parseMarks(w.file("attendance.json"));
  return (s) => { const d = dueOf(s, marks, w.entries, w.today); return d.counted && hasAllSince(w, s.since) ? d : null; };
}

export function StaffForm({ staff, onDone }: { staff: StaffRow | null; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const road = w.vehicles.length > 0;
  const paid = (v: Record<string, string>) => Number((v.salary ?? "").replace(/,/g, "")) > 0;
  const fields: Field[] = [
    { k: "name", label: t("Name", "Naam", "नाम"), wide: true }, { k: "phone", label: t("Phone", "Phone", "फ़ोन"), type: "phone", optional: true },
    { k: "role", label: t("Work", "Kaam", "काम"), type: "select", options: ROLES.map(([v, a, b, c]) => [v, t(a, b, c)] as const) },
    ...(road ? [{ k: "truck", label: t("Vehicle they run", "Kaun si gaadi chalate hain", "कौन सी गाड़ी चलाते हैं"), type: "select" as const, optional: true, wide: true, options: w.vehicles.map((v) => [v.id, v.number] as const) }] : []),
    { k: "salary", label: t("Monthly pay (₹)", "Mahine ki tankhwah (₹)", "महीने की तनख्वाह (₹)"), type: "money", optional: true, wide: true, hint: staff?.salary ? t("New pay counts from this month. Earlier months stay at the old pay.", "Nayi tankhwah is mahine se ginegi. Pichhle mahine purani par rahenge.", "नई तनख्वाह इस महीने से गिनेगी। पिछले महीने पुरानी पर रहेंगे।") : undefined },
    { k: "since", label: t("Count pay from", "Tankhwah kab se ginein", "तनख्वाह कब से गिनें"), type: "date", max: w.today, wide: true, show: paid, hint: t("The day they joined, or the day up to which old pay is cleared. What is not paid after it shows as due.", "Jis din se kaam par aaye, ya jis din tak ka purana hisaab saaf hai. Uske baad jo nahi diya wo baaki dikhega.", "जिस दिन से काम पर आए, या जिस दिन तक का पुराना हिसाब साफ़ है। उसके बाद जो नहीं दिया वह बाकी दिखेगा।") },
  ];
  return <ActionForm onDone={onDone} fields={fields} start={{ name: staff?.name ?? "", phone: staff?.phone ?? "", role: staff?.role || (w.profile.packId === "transport" ? "driver" : "other"), salary: staff?.salary ?? "", truck: staff?.vehicleId ?? "", since: staff?.since || (staff ? `${w.today.slice(0, 7)}-01` : w.today) }}
    onSave={async (v) => {
      const salary = (v.salary ?? "").replace(/,/g, "").trim();
      if (salary && !rupeesToPaise(salary)) return t("Write the pay as a number.", "Tankhwah number mein likho.", "तनख्वाह संख्या में लिखें।");
      const id = staff?.id ?? (await w.addParty((v.name ?? "").trim(), (v.phone ?? "").trim(), "person"));
      if (!id) return t("Could not add this name.", "Ye naam nahi juda.", "यह नाम नहीं जुड़ा।");
      const pay = newTerms(staff, salary, salary ? v.since ?? "" : staff?.since ?? "", w.today);
      const row = { name: (v.name ?? "").trim(), phone: (v.phone ?? "").trim(), role: v.role ?? "other", ...pay, ...(road ? { vehicleId: v.truck ?? "" } : {}) };
      const ok = await w.change("staff.json", (f) => {
        const list = (Array.isArray(f) ? f : []) as Array<Record<string, unknown>>;
        const old = list.find((s) => s?.id === id); const { removed: _r, ...kept } = old ?? {};
        return [...list.filter((s) => s?.id !== id), { vehicleId: "", ...kept, ...row, id }];
      });
      return ok ? null : word(w.lang, "failed");
    }} />;
}

const MARKS: ReadonlyArray<[Mark, string, string, string]> = [["P", "Present", "Aaya", "आए"], ["H", "Half day", "Aadha din", "आधा दिन"], ["A", "Absent", "Chhutti", "छुट्टी"]];
/** The whole list: who, which truck, today's attendance, this month's pay and what is due. */
export function StaffPanel() {
  const w = useWork(); const t = useSay(); const due = useDue(); const { sheet, show, close } = useSheet<"add" | { edit: StaffRow } | { off: StaffRow }>();
  const [date, setDate] = useState(w.today); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null);
  const marks = parseMarks(w.file("attendance.json")); const month = date.slice(0, 7);
  const dues = new Map(w.staff.map((s) => [s.id, due(s)])); const total = [...dues.values()].reduce((n, d) => n + (d?.duePaise ?? 0), 0);
  async function mark(id: string, m: Mark) {
    setBusy(true); setMsg(null);
    try { if (await w.change("attendance.json", (f) => withMarkIn(f, id, date, m))) w.reload(); else setMsg(word(w.lang, "failed")); } catch { setMsg(word(w.lang, "offline")); } finally { setBusy(false); }
  }
  return (
    <Panel title={`${t("Staff", "Staff", "स्टाफ़")} (${w.staff.length})`} action={<button type="button" onClick={() => show("add")} className={small}><Plus aria-hidden="true" className="size-3.5" />{t("Add", "Jodo", "जोड़ें")}</button>}>
      {total > 0 ? <p className="mb-3 rounded-xl bg-warning/10 px-3 py-2.5 text-sm">{t("Salary still to be paid", "Tankhwah deni baaki", "तनख्वाह देनी बाकी")}: <b className="tabular-nums text-warning">{formatRupees(total)}</b></p> : null}
      {w.staff.length === 0 ? <p className="py-3 text-sm text-muted">{t("Nobody yet. Add a driver, helper or worker.", "Abhi koi nahi. Driver, khalasi ya mazdoor jodo.", "अभी कोई नहीं। ड्राइवर, खलासी या मज़दूर जोड़ें।")}</p> : <>
        <label className="mb-1 grid max-w-xs gap-1.5 text-sm text-muted">{t("Attendance for", "Kis din ki haazri", "किस दिन की हाज़िरी")}<input type="date" value={date} max={w.today} onChange={(e) => setDate(e.target.value || w.today)} className={field} /></label>
        <ul>{w.staff.map((s) => {
          const pay = monthPay(s.salary, marks[s.id], month, w.today); const d = dues.get(s.id); const truck = w.vehicles.find((v) => v.id === s.vehicleId); const on = marks[s.id]?.[date];
          return (
            <li key={s.id} className="grid gap-2 border-t border-hairline py-3 text-sm first:border-0 lg:grid-cols-[minmax(0,1.2fr)_auto_minmax(0,1fr)_auto] lg:items-center lg:gap-4">
              <span className="min-w-0"><Open kind="person" id={s.id}>{s.name}</Open><span className="block text-xs text-muted">{ROLES.filter((r) => r[0] === s.role).map((r) => t(r[1], r[2], r[3]))[0] ?? ""}{truck ? <> · <Open kind="vehicle" id={truck.id}>{truck.number}</Open></> : null}</span></span>
              <span className="flex gap-1.5">{MARKS.map(([k, a, b, c]) => <button key={k} type="button" disabled={busy} aria-pressed={on === k} onClick={() => void mark(s.id, k)} className={`min-h-10 flex-1 whitespace-nowrap rounded-full border px-3 text-xs lg:flex-none ${on === k ? "border-primary bg-primary text-black" : "border-hairline-strong"}`}>{t(a, b, c)}</button>)}</span>
              <span className="text-xs text-muted">{pay.salaryPaise > 0 ? <>{monthWord(w.lang, month)}: <span className="tabular-nums text-foreground">{formatRupees(pay.payablePaise)}</span> ({pay.paidDays}/{pay.days} {t("days", "din", "दिन")})</> : t("No monthly pay set", "Tankhwah nahi likhi", "तनख्वाह नहीं लिखी")}
                {d && d.duePaise > 0 ? <span className="block text-sm text-warning">{t("Due", "Baaki", "बाकी")}: <span className="tabular-nums">{formatRupees(d.duePaise)}</span></span> : null}</span>
              <span className="flex gap-2"><button type="button" onClick={() => show({ edit: s })} className={small}>{t("Edit", "Badlo", "बदलें")}</button><button type="button" onClick={() => show({ off: s })} className={`${small} text-muted`}>{t("Remove", "Hatao", "हटाएँ")}</button></span>
            </li>
          );
        })}</ul>
        <p className="mt-2 text-xs text-muted">{t("A day not marked counts as worked.", "Jis din ki haazri nahi lagi, wo din kaam ka gina jata hai.", "जिस दिन की हाज़िरी नहीं लगी, वह दिन काम का गिना जाता है।")}</p></>}
      {msg ? <p role="alert" className="mt-2 text-sm text-red-400">{msg}</p> : null}
      {sheet === "add" ? <Sheet title={t("Add staff", "Staff jodo", "स्टाफ़ जोड़ें")} onClose={close}><StaffForm staff={null} onDone={close} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "edit" in sheet ? <Sheet title={sheet.edit.name} onClose={close}><StaffForm staff={sheet.edit} onDone={close} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "off" in sheet ? <Sheet title={sheet.off.name} onClose={close}><Confirm text={`${(dues.get(sheet.off.id)?.duePaise ?? 0) > 0 ? `${t("Salary still due", "Tankhwah baaki", "तनख्वाह बाकी")}: ${formatRupees(dues.get(sheet.off.id)?.duePaise ?? 0)}. ` : ""}${t("They leave the list. Their account and old entries stay.", "List se hat jayenge. Unka hisaab aur purani entries rahengi.", "सूची से हट जाएँगे। उनका हिसाब और पुरानी एंट्री रहेंगी।")}`} label={t("Remove", "Hatao", "हटाएँ")} onDone={close}
        onYes={async () => ((await w.change("staff.json", (f) => ((Array.isArray(f) ? f : []) as Array<Record<string, unknown>>).map((s) => (s?.id === sheet.off.id ? { ...s, removed: true } : s)))) ? null : word(w.lang, "failed"))} /></Sheet> : null}
    </Panel>
  );
}

/** The top of a staff member's page: what they do, their truck and their pay, and one button to correct it. */
export function StaffFacts({ staff }: { staff: StaffRow }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"edit">(); const truck = w.vehicles.find((v) => v.id === staff.vehicleId);
  const line = "flex flex-wrap items-center gap-x-2 text-sm text-muted";
  return (
    <div className="grid gap-1.5">
      <p className={line}>{ROLES.filter((r) => r[0] === staff.role).map((r) => t(r[1], r[2], r[3]))[0] ?? ""}{truck ? <><span>·</span><Open kind="vehicle" id={truck.id}>{truck.number}</Open></> : w.vehicles.length > 0 && staff.role !== "other" ? `· ${t("no vehicle chosen", "gaadi nahi chuni", "गाड़ी नहीं चुनी")}` : null}</p>
      {staff.salary ? <p className={line}>{t("Monthly pay", "Mahine ki tankhwah", "महीने की तनख्वाह")} <span className="tabular-nums text-foreground">{formatRupees(rupeesToPaise(staff.salary) ?? 0)}</span>{staff.since ? `${t("from", "", "")} ${dayWord(w.lang, staff.since)} ${t("", "se", "से")}` : null}</p> : null}
      <button type="button" onClick={() => show("edit")} className={`${small} w-fit`}><Pencil aria-hidden="true" className="size-3.5" />{t("Edit details", "Jaankari badlo", "जानकारी बदलें")}</button>
      {sheet ? <Sheet title={staff.name} onClose={close}><StaffForm staff={staff} onDone={close} /></Sheet> : null}
    </div>
  );
}

const ACTIONS: ReadonlyArray<[StaffAction, string, string, string]> = [["salary", "Pay salary", "Tankhwah do", "तनख्वाह दें"], ["bhatta", "Daily allowance", "Bhatta do", "भत्ता दें"], ["advance", "Advance on salary", "Tankhwah ka advance", "तनख्वाह का एडवांस"], ["bills", "Bills for advance", "Advance ka hisaab", "एडवांस का हिसाब"], ["returned", "Cash returned", "Cash wapas mila", "नकद वापस मिला"]];
const NOTE: Record<StaffAction, string> = { salary: "Salary", bhatta: "Daily allowance", advance: "Advance", bills: "Bills for advance", returned: "Advance returned" };
/** A staff member's own buttons: what is due to them, what they were paid, given, and gave back. */
export function StaffActions({ staff }: { staff: StaffRow }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<StaffAction>(); const due = useDue()(staff);
  const s = staffSummary(w.entries.map((e) => ({ type: e.type, amount: e.amount, accountId: e.accountId ?? null, borrowLendId: e.borrowLendId ?? null, tags: tagText(e.tags) })), staff.id);
  const pending = w.people.find((p) => p.id === staff.id)?.netPaise ?? s.pendingPaise;
  const action = ACTIONS.find((a) => a[0] === sheet); const open = due?.months.filter((m) => m.leftPaise > 0) ?? [];
  const usual = w.vehicles.some((v) => v.id === staff.vehicleId) ? staff.vehicleId : "";
  return (
    <>
      <Tiles list={[[t("Salary due", "Tankhwah baaki", "तनख्वाह बाकी"), due ? formatRupees(due.duePaise) : "-"], [t("Salary paid", "Tankhwah di", "तनख्वाह दी"), formatRupees(s.salaryPaise)], [t("Allowance paid", "Bhatta diya", "भत्ता दिया"), formatRupees(s.bhattaPaise)], [t("Advance still with them", "Advance baaki", "एडवांस बाकी"), rs(pending)],
        ...(s.spentPaise > 0 ? [[t("Spent through them", "Inke haath se kharcha", "इनके हाथ से ख़र्च"), formatRupees(s.spentPaise)] as [string, string]] : []), ...(s.collectedPaise > 0 ? [[t("Collected by them", "Inhone paisa liya", "इन्होंने पैसा लिया"), formatRupees(s.collectedPaise)] as [string, string]] : [])]} />
      {open.length > 0 ? <Panel title={t("Months still due", "Kis mahine ka baaki hai", "किस महीने का बाकी है")}><ul>{open.map((m) => <li key={m.month} className="flex justify-between gap-3 border-t border-hairline py-2.5 text-sm first:border-0"><span>{monthWord(w.lang, m.month)} {m.month.slice(0, 4)}{m.leftPaise < m.payablePaise ? <span className="block text-xs text-muted">{t("of", "kul", "कुल")} {formatRupees(m.payablePaise)}</span> : null}</span><span className="tabular-nums text-warning">{formatRupees(m.leftPaise)}</span></li>)}</ul></Panel> : null}
      {due && due.duePaise === 0 && staff.salary ? <p className="text-sm text-emerald-400">{due.aheadPaise > 0 ? `${t("Paid already for this month", "Is mahine ka pehle de diya", "इस महीने का पहले दे दिया")}: ${formatRupees(due.aheadPaise)}` : t("No salary is due for the months gone by.", "Pichhle mahino ki tankhwah baaki nahi.", "पिछले महीनों की तनख्वाह बाकी नहीं।")}</p> : null}
      {staff.salary && !staff.since ? <p className="text-sm text-warning">{t("Press Edit details and write from which day to count the pay. Then what is not paid shows here as due.", "Jaankari badlo dabao aur likho tankhwah kab se ginni hai. Phir jo nahi diya wo yahan baaki dikhega.", "जानकारी बदलें दबाएँ और लिखें तनख्वाह कब से गिननी है। फिर जो नहीं दिया वह यहाँ बाकी दिखेगा।")}</p> : null}
      {staff.since && !due ? <p className="text-xs text-muted">{t("There are more entries than this page holds, so the due is shown in the phone app only.", "Entries bahut zyada hain, isliye baaki sirf phone app mein dikhega.", "एंट्री बहुत ज़्यादा हैं, इसलिए बाकी सिर्फ़ फ़ोन ऐप में दिखेगा।")}</p> : null}
      <div className="flex flex-wrap gap-2">{ACTIONS.filter(([k]) => (k !== "bills" && k !== "returned") || pending > 0).map(([k, a, b, c], i) => <button key={k} type="button" onClick={() => show(k)} className={i === 0 ? primary : button}>{t(a, b, c)}</button>)}</div>
      {action && sheet ? (
        <Sheet title={`${t(action[1], action[2], action[3])}: ${staff.name}`} onClose={close}>
          <ActionForm key={sheet} onDone={close} start={{ amount: sheet === "salary" ? (due && due.duePaise > 0 ? String(due.duePaise / 100) : staff.salary) : "", date: w.today, truck: usual }}
            fields={[{ k: "amount", label: t("Amount (₹)", "Kitna (₹)", "कितना (₹)"), type: "money" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today }, ...(sheet === "bills" ? [] : [{ k: "account", label: word(w.lang, "account"), type: "account" as const, wide: true }]),
              ...(w.vehicles.length > 0 ? [{ k: "truck", label: word(w.lang, "vehicle"), type: "select" as const, optional: true, wide: true, options: w.vehicles.map((v) => [v.id, v.number] as const) }] : []), { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true }]}
            onSave={async (v) => {
              const amount = rupeesToPaise(v.amount ?? "");
              if (!amount) return word(w.lang, "pAmount");
              if ((sheet === "bills" || sheet === "returned") && amount > pending) return `${word(w.lang, "pTooMuch")} ${rs(pending)}`;
              return (await w.add(staffEvent(sheet, staff, amount, v.account ?? "", v.note ?? "", NOTE, v.truck ?? ""), v.date)) ? null : word(w.lang, "failed");
            }} />
        </Sheet>
      ) : null}
    </>
  );
}
