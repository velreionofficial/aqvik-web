"use client";

/** Accounts, a transfer between them, a corrected entry, a person's details and a person's pay (S111). */
import { useState } from "react";
import { ArrowLeftRight, Pencil, Plus } from "lucide-react";

import { categoryGroups, categoryLabel, categoryName } from "@/lib/app/categories";
import { retag } from "@/lib/app/staffTags";
import type { OParty } from "@/lib/app/overview";
import { isBusiness, rupeesToPaise } from "@/lib/app/profiles";
import { dayOf } from "@/lib/app/report";
import { tagsOf, tagValue } from "@/lib/app/books";
import { editItems, paiseText, type WEntry } from "@/lib/app/writes";
import { typeWord, word } from "@/lib/app/words";
import { TYPED } from "./pieces";
import { button, primary } from "./details";
import { Heading, Open, Panel } from "./home";
import { ActionForm, rs, Sheet, small, Tiles, useSay, useSheet, useWork, type Field } from "./work";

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
  const pack = isBusiness(w.profile) ? w.profile.packId : "salaried"; const hi = w.lang === "hi";
  const options = flow ? categoryGroups(pack, flow).flatMap((g) => g.items.map((x) => [x.id, g.name && g.name !== "own" && x.name !== g.name ? `${categoryLabel(g.name, hi)}: ${categoryLabel(x.name, hi)}` : categoryLabel(x.name, hi)] as const)) : [];
  const own = e.categoryId && !options.some(([id]) => id === e.categoryId) ? [[e.categoryId, categoryName(e.categoryId) ? categoryLabel(categoryName(e.categoryId) ?? "", hi) : t("As it is", "Jaisa hai", "जैसा है")] as const] : [];
  // S114: whose it was. An entry of a trip, a site or a booking keeps that record's truck.
  const truck = tagValue(e.tags, "veh:") ?? ""; const who = tagValue(e.tags, "staff:") ?? "";
  const shop = Boolean(flow) && isBusiness(w.profile); const bound = tagsOf(e.tags).some((x) => /^(trip|site|bkg|crop):/.test(x));
  const trucks = w.vehicles.map((v) => [v.id, v.number] as const); const crew = w.staff.map((x) => [x.id, x.name] as const);
  const askTruck = shop && !bound && (trucks.length > 0 || truck !== ""); const askCrew = shop && (crew.length > 0 || who !== "");
  const keep = (list: ReadonlyArray<readonly [string, string]>, id: string, name: string) => (id && !list.some(([x]) => x === id) ? [[id, name] as const, ...list] : list);
  const fields: Field[] = [
    { k: "amount", label: t("Amount (₹)", "Kitna (₹)", "कितना (₹)"), type: "money" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today },
    ...(e.accountId ? [{ k: "account", label: word(w.lang, "account"), type: "account" as const, wide: true }] : []),
    ...(flow ? [{ k: "category", label: word(w.lang, "forWhat"), type: "select" as const, options: [[TYPED, word(w.lang, "ownKind")] as const, ...own, ...options], optional: true, wide: true }, { k: "typed", label: word(w.lang, "ownKindName"), wide: true, show: (v: Record<string, string>) => v.category === TYPED }] : []),
    ...(askTruck ? [{ k: "truck", label: word(w.lang, "vehicle"), type: "select" as const, options: keep(trucks, truck, truck), optional: true }] : []),
    ...(askCrew ? [{ k: "who", label: t("Driver or staff", "Driver ya staff", "ड्राइवर या स्टाफ़"), type: "select" as const, options: keep(crew, who, w.people.find((p) => p.id === who)?.name ?? t("As it is", "Jaisa hai", "जैसा है")), optional: true }] : []),
    { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true },
  ];
  return <ActionForm fields={fields} onDone={onDone} start={{ amount: paiseText(e.amount), date: dayOf(e.occurredAt), account: e.accountId ?? "", category: e.categoryId ?? "", note: e.note ?? "", truck, who }} onSave={async (v) => {
    const amount = rupeesToPaise(v.amount ?? "");
    if (!amount) return word(w.lang, "pAmount");
    if (v.category === TYPED && (!(v.typed ?? "").trim() || (v.typed ?? "").includes("/"))) return word(w.lang, "pKind");
    const kind = v.category === TYPED && flow ? await w.addCategory(v.typed ?? "", pack, flow) : v.category;
    if (kind === null) return word(w.lang, "failed");
    const id = crypto.randomUUID();
    const ok = await w.push(editItems(e, { amount, ...(e.accountId ? { accountId: v.account } : {}), ...(e.borrowLendId ? { borrowLendId: e.borrowLendId } : {}), ...(kind ? { categoryId: kind } : {}), note: v.note ?? "", day: v.date ?? w.today, ...(askTruck || askCrew ? { tags: retag(e.tags, { vehicleId: askTruck ? v.truck ?? "" : truck, staffId: askCrew ? v.who ?? "" : who, category: categoryName(kind) ?? null, wasCategory: categoryName(e.categoryId) ?? null }) } : {}) }, { id, now: new Date().toISOString(), today: w.today, oldDay: dayOf(e.occurredAt) }));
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

/** Edit and delete for one entry, shown inside its open row. */
export function EditButton({ e }: { e: WEntry }) {
  const w = useWork(); const [open, setOpen] = useState(false);
  return <><button type="button" onClick={() => setOpen(true)} className={small}><Pencil aria-hidden="true" className="size-3.5" />{word(w.lang, "edit")}</button>
    {open ? <Sheet title={`${word(w.lang, "edit")}: ${typeWord(w.lang, e.type)}`} onClose={() => setOpen(false)}><EditEntryForm e={e} onDone={() => setOpen(false)} /></Sheet> : null}</>;
}
