"use client";

/** Accounts, a transfer between them, a corrected entry, a person's details and a person's pay (S111). */
import { useState } from "react";
import { ArrowLeftRight, Pencil, Plus } from "lucide-react";

import { categoriesFor, categoryId, categoryLabel, categoryName } from "@/lib/app/categories";
import type { StaffAction } from "@/lib/app/core/staff";
import { staffSummary } from "@/lib/app/core/staff";
import type { OParty } from "@/lib/app/overview";
import { formatRupees, isBusiness, rupeesToPaise } from "@/lib/app/profiles";
import { dayOf } from "@/lib/app/report";
import { editItems, paiseText, staffEvent, tagText, type WEntry } from "@/lib/app/writes";
import { typeWord, word } from "@/lib/app/words";
import { button, primary } from "./details";
import { Heading, Open, Panel } from "./home";
import { ActionForm, Confirm, rs, Sheet, small, Tiles, useSay, useSheet, useWork, type Field, type StaffRow } from "./work";

const ACCOUNT_TYPES = [["cash", "Cash", "Cash", "नकद"], ["bank", "Bank", "Bank", "बैंक"], ["upi_wallet", "UPI wallet", "UPI wallet", "यूपीआई वॉलेट"], ["credit_card", "Credit card", "Credit card", "क्रेडिट कार्ड"], ["loan_account", "Loan", "Loan", "लोन"], ["investment_account", "Investment", "Nivesh", "निवेश"]] as const;
export interface AccountApi { save: (id: string | null, d: { name: string; type: string; openingPaise: number }) => Promise<boolean> }

export function AccountForm({ api, account, onDone }: { api: AccountApi; account: { id: string; name: string } | null; onDone: () => void }) {
  const t = useSay();
  const fields: Field[] = [{ k: "name", label: t("Name", "Naam", "नाम"), wide: true },
    ...(account ? [] : [{ k: "type", label: t("Type", "Kis tarah ka", "प्रकार"), type: "select" as const, options: ACCOUNT_TYPES.map(([v, a, b, c]) => [v, t(a, b, c)] as const) }, { k: "opening", label: t("Money in it now (₹)", "Abhi kitna paisa hai (₹)", "अभी कितना पैसा है (₹)"), type: "money" as const, optional: true }])];
  return <ActionForm fields={fields} start={{ name: account?.name ?? "" }} onDone={onDone} onSave={async (v) => {
    const typed = (v.opening ?? "").trim(); const opening = typed === "" || Number(typed) === 0 ? 0 : rupeesToPaise(typed);
    if (opening === null) return t("Write the money as a number.", "Paisa number mein likho.", "पैसा संख्या में लिखें।");
    return (await api.save(account?.id ?? null, { name: (v.name ?? "").trim().slice(0, 60), type: v.type || "cash", openingPaise: opening })) ? null : t("Could not save. Try again.", "Save nahi hua. Phir se karo.", "सेव नहीं हुआ। फिर से करें।");
  }} />;
}

export function TransferForm({ from = "", editing, onDone }: { from?: string; editing?: WEntry; onDone: () => void }) {
  const w = useWork(); const t = useSay();
  return <ActionForm onDone={onDone} start={editing ? { from: editing.accountId ?? "", to: editing.counterAccountId ?? "", amount: paiseText(editing.amount), date: dayOf(editing.occurredAt), note: editing.note ?? "" } : { from, to: "", date: w.today }}
    fields={[{ k: "from", label: t("From account", "Kis account se", "किस खाते से"), type: "account" }, { k: "to", label: t("To account", "Kis account mein", "किस खाते में"), type: "account" }, { k: "amount", label: t("Amount (₹)", "Kitna (₹)", "कितना (₹)"), type: "money" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today }, { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true }]}
    onSave={async (v) => {
      const amount = rupeesToPaise(v.amount ?? "");
      if (!amount) return word(w.lang, "pAmount");
      if (v.from === v.to) return t("Choose two different accounts.", "Do alag account chuno.", "दो अलग खाते चुनें।");
      const now = new Date().toISOString();
      const ok = editing ? await w.push(editItems(editing, { amount, accountId: v.from, counterAccountId: v.to, note: v.note ?? "", day: v.date ?? w.today }, { id: crypto.randomUUID(), now, today: w.today, oldDay: dayOf(editing.occurredAt) }))
        : await w.add({ type: "transfer", amount, accountId: v.from, counterAccountId: v.to, note: v.note ?? "", tags: ["book:shop"] }, v.date);
      return ok ? null : word(w.lang, "failed");
    }} />;
}

/** One entry put right: its amount, day, account, person, what it was for and the note. Its truck, trip or crop stay. */
export function EditEntryForm({ e, onDone }: { e: WEntry; onDone: () => void }) {
  const w = useWork(); const t = useSay();
  if (e.type === "transfer") return <TransferForm editing={e} onDone={onDone} />;
  const flow = e.type === "income" || e.type === "expense" ? e.type : null;
  const names = flow ? categoriesFor(isBusiness(w.profile) ? w.profile.packId : "salaried", flow) : [];
  const options = names.map((n) => [categoryId(flow ?? "expense", n), categoryLabel(n, w.lang === "hi")] as const);
  const own = e.categoryId && !options.some(([id]) => id === e.categoryId) ? [[e.categoryId, categoryName(e.categoryId) ? categoryLabel(categoryName(e.categoryId) ?? "", w.lang === "hi") : t("As it is", "Jaisa hai", "जैसा है")] as const] : [];
  const fields: Field[] = [
    { k: "amount", label: t("Amount (₹)", "Kitna (₹)", "कितना (₹)"), type: "money" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today },
    ...(e.accountId ? [{ k: "account", label: word(w.lang, "account"), type: "account" as const, wide: true }] : []),
    ...(flow ? [{ k: "category", label: word(w.lang, "forWhat"), type: "select" as const, options: [...own, ...options], optional: true, wide: true }] : []),
    { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true },
  ];
  return <ActionForm fields={fields} onDone={onDone} start={{ amount: paiseText(e.amount), date: dayOf(e.occurredAt), account: e.accountId ?? "", category: e.categoryId ?? "", note: e.note ?? "" }} onSave={async (v) => {
    const amount = rupeesToPaise(v.amount ?? "");
    if (!amount) return word(w.lang, "pAmount");
    const id = crypto.randomUUID();
    const ok = await w.push(editItems(e, { amount, ...(e.accountId ? { accountId: v.account } : {}), ...(e.borrowLendId ? { borrowLendId: e.borrowLendId } : {}), ...(v.category ? { categoryId: v.category } : {}), note: v.note ?? "", day: v.date ?? w.today }, { id, now: new Date().toISOString(), today: w.today, oldDay: dayOf(e.occurredAt) }));
    if (!ok) return word(w.lang, "failed");
    // Its photos are kept under the entry's id: they follow it.
    const photos = w.file("photos.json");
    if (photos && typeof photos === "object" && e.id in photos) await w.change("photos.json", (f) => { const { [e.id]: mine, ...rest } = (f ?? {}) as Record<string, unknown>; return mine ? { ...rest, [id]: mine } : rest; });
    return null;
  }} />;
}

export function AccountsPage({ title, api }: { title: string; api: AccountApi }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"add" | "move" | { id: string; name: string }>();
  const total = w.accounts.reduce((s, a) => s + (Number(a.currentBalance) || 0), 0);
  return (
    <div className="grid gap-4">
      <Heading title={title} action={<div className="flex gap-2">{w.accounts.length > 1 ? <button type="button" onClick={() => show("move")} className={button}><ArrowLeftRight aria-hidden="true" className="size-4 text-muted" />{t("Transfer", "Transfer", "ट्रांसफ़र")}</button> : null}<button type="button" onClick={() => show("add")} className={primary}><Plus aria-hidden="true" className="size-4" />{t("Add", "Jodo", "जोड़ें")}</button></div>} />
      <Tiles list={[[t("In all", "Kul", "कुल"), rs(total)]]} />
      <Panel>{w.accounts.length === 0 ? <p className="py-3 text-sm text-muted">{t("No account yet. Add Cash first.", "Abhi koi account nahi. Pehle Cash jodo.", "अभी कोई खाता नहीं। पहले नकद जोड़ें।")}</p> : <ul>{w.accounts.map((a) => (
        <li key={a.id} className="flex items-center gap-3 border-t border-hairline py-2 text-sm first:border-0"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><Open kind="account" id={a.id}>{a.name}</Open></span><span className="tabular-nums">{rs(Number(a.currentBalance) || 0)}</span>
          <button type="button" onClick={() => show({ id: a.id, name: a.name })} aria-label={`${t("Edit", "Badlo", "बदलें")}: ${a.name}`} className={`${small} !px-2.5`}><Pencil aria-hidden="true" className="size-3.5" /></button></li>
      ))}</ul>}</Panel>
      {sheet === "add" ? <Sheet title={t("New account", "Naya account", "नया खाता")} onClose={close}><AccountForm api={api} account={null} onDone={close} /></Sheet> : null}
      {sheet === "move" ? <Sheet title={t("Move money between accounts", "Ek account se dusre mein", "एक खाते से दूसरे में")} onClose={close}><TransferForm onDone={close} /></Sheet> : null}
      {sheet && typeof sheet === "object" ? <Sheet title={sheet.name} onClose={close}><AccountForm api={api} account={sheet} onDone={close} /></Sheet> : null}
    </div>
  );
}

/* ---- people ---- */
export function PartyForm({ person, onSave, onDone }: { person: OParty; onSave: (id: string, d: { name: string; phone: string; partyType: string }) => Promise<string | null>; onDone: () => void }) {
  const t = useSay();
  return <ActionForm onDone={onDone} start={{ name: person.name, phone: person.phone ?? "", type: person.partyType === "supplier" ? "supplier" : "customer" }}
    fields={[{ k: "name", label: t("Name", "Naam", "नाम"), wide: true }, { k: "phone", label: t("Phone", "Phone", "फ़ोन"), type: "phone", optional: true }, { k: "type", label: t("Who are they?", "Kaun hain?", "कौन हैं?"), type: "select", options: [["customer", t("Customer", "Customer", "ग्राहक")], ["supplier", t("Supplier", "Supplier", "सप्लायर")]] }]}
    onSave={(v) => onSave(person.id, { name: (v.name ?? "").trim(), phone: (v.phone ?? "").trim(), partyType: v.type ?? "customer" })} />;
}

const ROLES = [["driver", "Driver", "Driver", "ड्राइवर"], ["khalasi", "Helper (khalasi)", "Khalasi", "खलासी"], ["other", "Other", "Aur", "और"]] as const;
export function StaffForm({ staff, onDone }: { staff: StaffRow | null; onDone: () => void }) {
  const w = useWork(); const t = useSay();
  return <ActionForm onDone={onDone} start={{ name: staff?.name ?? "", phone: staff?.phone ?? "", role: staff?.role || (w.profile.packId === "transport" ? "driver" : "other"), salary: staff?.salary ?? "" }}
    fields={[{ k: "name", label: t("Name", "Naam", "नाम"), wide: true }, { k: "phone", label: t("Phone", "Phone", "फ़ोन"), type: "phone", optional: true }, { k: "role", label: t("Work", "Kaam", "काम"), type: "select", options: ROLES.map(([v, a, b, c]) => [v, t(a, b, c)] as const) }, { k: "salary", label: t("Monthly pay (₹)", "Mahine ki tankhwah (₹)", "महीने की तनख्वाह (₹)"), type: "money", optional: true }]}
    onSave={async (v) => {
      const salary = (v.salary ?? "").replace(/,/g, "").trim();
      if (salary && !rupeesToPaise(salary)) return t("Write the pay as a number.", "Tankhwah number mein likho.", "तनख्वाह संख्या में लिखें।");
      const id = staff?.id ?? (await w.addParty((v.name ?? "").trim(), (v.phone ?? "").trim(), "person"));
      if (!id) return t("Could not add this name.", "Ye naam nahi juda.", "यह नाम नहीं जुड़ा।");
      const row = { name: (v.name ?? "").trim(), phone: (v.phone ?? "").trim(), role: v.role ?? "other", salary };
      const ok = await w.change("staff.json", (f) => {
        const list = (Array.isArray(f) ? f : []) as Array<Record<string, unknown>>;
        const old = list.find((s) => s?.id === id); const { removed: _r, ...kept } = old ?? {};
        return [...list.filter((s) => s?.id !== id), { vehicleId: "", ...kept, ...row, id }];
      });
      return ok ? null : word(w.lang, "failed");
    }} />;
}
export function StaffPanel() {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"add" | { edit: StaffRow } | { off: StaffRow }>();
  return (
    <Panel title={`${t("Staff", "Staff", "स्टाफ़")} (${w.staff.length})`} action={<button type="button" onClick={() => show("add")} className={small}><Plus aria-hidden="true" className="size-3.5" />{t("Add", "Jodo", "जोड़ें")}</button>}>
      {w.staff.length === 0 ? <p className="py-3 text-sm text-muted">{t("Nobody yet. Add a driver, helper or worker.", "Abhi koi nahi. Driver, khalasi ya mazdoor jodo.", "अभी कोई नहीं। ड्राइवर, खलासी या मज़दूर जोड़ें।")}</p> : <ul>{w.staff.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center gap-2 border-t border-hairline py-2 text-sm first:border-0"><span className="min-w-0 flex-1"><Open kind="person" id={s.id}>{s.name}</Open><span className="block text-xs text-muted">{[ROLES.filter((r) => r[0] === s.role).map((r) => t(r[1], r[2], r[3]))[0] ?? "", s.salary ? `${formatRupees(rupeesToPaise(s.salary) ?? 0)} / ${t("month", "mahina", "महीना")}` : ""].filter(Boolean).join(" · ")}</span></span>
          <button type="button" onClick={() => show({ edit: s })} className={small}>{t("Edit", "Badlo", "बदलें")}</button><button type="button" onClick={() => show({ off: s })} className={`${small} text-muted`}>{t("Remove", "Hatao", "हटाएँ")}</button></li>
      ))}</ul>}
      {sheet === "add" ? <Sheet title={t("Add staff", "Staff jodo", "स्टाफ़ जोड़ें")} onClose={close}><StaffForm staff={null} onDone={close} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "edit" in sheet ? <Sheet title={sheet.edit.name} onClose={close}><StaffForm staff={sheet.edit} onDone={close} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "off" in sheet ? <Sheet title={sheet.off.name} onClose={close}><Confirm text={t("They leave the list. Their account and old entries stay.", "List se hat jayenge. Unka hisaab aur purani entries rahengi.", "सूची से हट जाएँगे। उनका हिसाब और पुरानी एंट्री रहेंगी।")} label={t("Remove", "Hatao", "हटाएँ")} onDone={close}
        onYes={async () => ((await w.change("staff.json", (f) => ((Array.isArray(f) ? f : []) as Array<Record<string, unknown>>).map((s) => (s?.id === sheet.off.id ? { ...s, removed: true } : s)))) ? null : word(w.lang, "failed"))} /></Sheet> : null}
    </Panel>
  );
}

const ACTIONS: ReadonlyArray<[StaffAction, string, string, string]> = [["salary", "Pay salary", "Tankhwah do", "तनख्वाह दें"], ["bhatta", "Daily allowance", "Bhatta do", "भत्ता दें"], ["advance", "Give advance", "Advance do", "एडवांस दें"], ["bills", "Bills for advance", "Advance ka hisaab", "एडवांस का हिसाब"], ["returned", "Cash returned", "Cash wapas mila", "नकद वापस मिला"]];
const NOTE: Record<StaffAction, string> = { salary: "Salary", bhatta: "Daily allowance", advance: "Advance", bills: "Bills for advance", returned: "Advance returned" };
/** A staff member's own buttons: what they were paid, given, and gave back. */
export function StaffActions({ staff }: { staff: StaffRow }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<StaffAction>();
  const s = staffSummary(w.entries.map((e) => ({ type: e.type, amount: e.amount, accountId: e.accountId ?? null, borrowLendId: e.borrowLendId ?? null, tags: tagText(e.tags) })), staff.id);
  const pending = w.people.find((p) => p.id === staff.id)?.netPaise ?? s.pendingPaise;
  const action = ACTIONS.find((a) => a[0] === sheet);
  return (
    <>
      <Tiles list={[[t("Salary paid", "Tankhwah di", "तनख्वाह दी"), formatRupees(s.salaryPaise)], [t("Allowance paid", "Bhatta diya", "भत्ता दिया"), formatRupees(s.bhattaPaise)], [t("Advance still with them", "Advance baaki", "एडवांस बाकी"), rs(pending)], [t("Monthly pay", "Mahine ki tankhwah", "महीने की तनख्वाह"), staff.salary ? formatRupees(rupeesToPaise(staff.salary) ?? 0) : "-"]]} />
      <div className="flex flex-wrap gap-2">{ACTIONS.filter(([k]) => (k !== "bills" && k !== "returned") || pending > 0).map(([k, a, b, c], i) => <button key={k} type="button" onClick={() => show(k)} className={i === 0 ? primary : button}>{t(a, b, c)}</button>)}</div>
      {action && sheet ? (
        <Sheet title={`${t(action[1], action[2], action[3])}: ${staff.name}`} onClose={close}>
          <ActionForm key={sheet} onDone={close} start={{ amount: sheet === "salary" ? staff.salary : "", date: w.today }}
            fields={[{ k: "amount", label: t("Amount (₹)", "Kitna (₹)", "कितना (₹)"), type: "money" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today }, ...(sheet === "bills" ? [] : [{ k: "account", label: word(w.lang, "account"), type: "account" as const, wide: true }]), { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true }]}
            onSave={async (v) => {
              const amount = rupeesToPaise(v.amount ?? "");
              if (!amount) return word(w.lang, "pAmount");
              if ((sheet === "bills" || sheet === "returned") && amount > pending) return `${word(w.lang, "pTooMuch")} ${rs(pending)}`;
              return (await w.add(staffEvent(sheet, staff, amount, v.account ?? "", v.note ?? "", NOTE), v.date)) ? null : word(w.lang, "failed");
            }} />
        </Sheet>
      ) : null}
    </>
  );
}

/** Edit and delete for one entry, shown inside its open row. */
export function EditButton({ e }: { e: WEntry }) {
  const w = useWork(); const [open, setOpen] = useState(false);
  return <><button type="button" onClick={() => setOpen(true)} className={small}><Pencil aria-hidden="true" className="size-3.5" />{word(w.lang, "edit")}</button>
    {open ? <Sheet title={`${word(w.lang, "edit")}: ${typeWord(w.lang, e.type)}`} onClose={() => setOpen(false)}><EditEntryForm e={e} onDone={() => setOpen(false)} /></Sheet> : null}</>;
}
