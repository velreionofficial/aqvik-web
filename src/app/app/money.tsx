"use client";

/** Accounts, a transfer between them, a corrected entry, a person's details and a person's pay (S111). */
import { atHand, savedIn } from "@/lib/app/saved";
import { useRef, useState } from "react";
import { ArrowLeftRight, Pencil, Plus } from "lucide-react";

import { categoryGroups, categoryLabel, categoryName } from "@/lib/app/categories";
import { asPayment } from "@/lib/app/customerBook";
import { bankLine, bankText } from "@/lib/app/core/bankLine";
import { hasPhotos, movePhotos } from "@/lib/app/photos";
import { retag } from "@/lib/app/staffTags";
import type { OParty } from "@/lib/app/overview";
import { isBusiness, rupeesToPaise } from "@/lib/app/profiles";
import { dayOf } from "@/lib/app/report";
import { isOldDue, OLD_DUE, tagsOf, tagValue } from "@/lib/app/books";
import { editItems, paiseText, type WEntry } from "@/lib/app/writes";
import { typeWord, word } from "@/lib/app/words";
import { TYPED } from "./pieces";
import { button, primary } from "./details";
import { Heading, Open, Panel } from "./home";
import { ActionForm, partyId, rs, Sheet, small, Tiles, useSay, useSheet, useWork, type Field } from "./work";

const ACCOUNT_TYPES = [["cash", "Cash", "Cash", "नकद"], ["bank", "Bank", "Bank", "बैंक"], ["upi_wallet", "UPI wallet", "UPI wallet", "यूपीआई वॉलेट"], ["credit_card", "Credit card", "Credit card", "क्रेडिट कार्ड"], ["loan_account", "Loan", "Loan", "लोन"], ["investment_account", "Investment", "Nivesh", "निवेश"]] as const;
export interface AccountApi { save: (id: string | null, d: { name: string; type: string; openingPaise: number; /** Which bank; undefined leaves it as it is. */ bank?: string }) => Promise<boolean> }

const typeName = (t: ReturnType<typeof useSay>, type?: string) => { const x = ACCOUNT_TYPES.find(([k]) => k === type); return x ? t(x[1], x[2], x[3]) : ""; };

export function AccountForm({ api, account, onDone }: { api: AccountApi; account: { id: string; name: string; type?: string; institutionName?: string } | null; onDone: () => void }) {
  const t = useSay(); const was = bankLine(account?.institutionName); const isBank = (v: Record<string, string>) => (account ? account.type : v.type) === "bank";
  const fields: Field[] = [{ k: "name", label: t("Name", "Naam", "नाम"), wide: true },
    ...(account ? [] : [{ k: "type", label: t("Type", "Kis tarah ka", "प्रकार"), type: "select" as const, options: ACCOUNT_TYPES.map(([v, a, b, c]) => [v, t(a, b, c)] as const) }, { k: "opening", label: t("Money in it now (₹)", "Abhi kitna paisa hai (₹)", "अभी कितना पैसा है (₹)"), type: "money" as const, optional: true }]),
    { k: "bank", label: t("Which bank?", "Kaun sa bank?", "कौन सा बैंक?"), optional: true, wide: true, show: isBank }, { k: "kind", label: t("Savings or current", "Saving ya current", "सेविंग या करंट"), type: "select", optional: true, options: [["Savings", t("Savings", "Saving", "सेविंग")], ["Current", t("Current", "Current", "करंट")], ["OD / CC", "OD / CC"]], show: isBank },
    { k: "last4", label: t("Last 4 digits of account no.", "Account no. ke aakhri 4 ank", "खाता नं. के आख़िरी 4 अंक"), type: "number", optional: true, show: isBank, hint: t("Only the last 4 are kept, to tell accounts apart.", "Sirf aakhri 4 rakhte hain, pehchan ke liye.", "सिर्फ़ आख़िरी 4 रखते हैं, पहचान के लिए।") }];
  return <ActionForm fields={fields} start={{ name: account?.name ?? "", bank: was.bank, kind: was.kind, last4: was.last4 }} onDone={onDone} onSave={async (v) => {
    const typed = (v.opening ?? "").trim(); const opening = typed === "" || Number(typed) === 0 ? 0 : rupeesToPaise(typed);
    if (opening === null) return t("Write the money as a number.", "Paisa number mein likho.", "पैसा संख्या में लिखें।");
    return (await api.save(account?.id ?? null, { name: (v.name ?? "").trim().slice(0, 60), type: v.type || "cash", openingPaise: opening, ...(isBank(v) ? { bank: bankText({ bank: v.bank ?? "", kind: v.kind ?? "", last4: v.last4 ?? "" }) } : {}) })) ? null : t("Could not save. Try again.", "Save nahi hua. Phir se karo.", "सेव नहीं हुआ। फिर से करें।");
  }} />;
}

export function TransferForm({ from = "", editing, onDone }: { from?: string; editing?: WEntry; onDone: () => void }) {
  const w = useWork(); const t = useSay();
  return <ActionForm onDone={onDone} start={editing ? { from: editing.accountId ?? "", to: editing.counterAccountId ?? "", amount: paiseText(editing.amount), date: dayOf(editing.occurredAt), note: editing.note ?? "" } : { from, to: "", date: w.today }}
    fields={[{ k: "from", label: t("From account", "Kis account se", "किस खाते से"), type: "account", saved: true }, { k: "to", label: t("To account", "Kis account mein", "किस खाते में"), type: "account", saved: true }, { k: "amount", label: t("Amount (₹)", "Kitna (₹)", "कितना (₹)"), type: "money" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today }, { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true }]}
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
  const pack = isBusiness(w.profile) ? w.profile.packId : "salaried";
  const options = flow ? categoryGroups(pack, flow).flatMap((g) => g.items.map((x) => [x.id, g.name && g.name !== "own" && x.name !== g.name ? `${categoryLabel(g.name, w.lang)}: ${categoryLabel(x.name, w.lang)}` : categoryLabel(x.name, w.lang)] as const)) : [];
  const own = e.categoryId && !options.some(([id]) => id === e.categoryId) ? [[e.categoryId, categoryName(e.categoryId) ? categoryLabel(categoryName(e.categoryId) ?? "", w.lang) : t("As it is", "Jaisa hai", "जैसा है")] as const] : [];
  // S114: whose it was. An entry of a trip, a site or a booking keeps that record's truck.
  const truck = tagValue(e.tags, "veh:") ?? ""; const who = tagValue(e.tags, "staff:") ?? "";
  const shop = Boolean(flow) && isBusiness(w.profile); const bound = tagsOf(e.tags).some((x) => /^(trip|site|bkg|crop):/.test(x));
  const trucks = w.vehicles.map((v) => [v.id, v.number] as const); const crew = w.staff.map((x) => [x.id, x.name] as const);
  const askTruck = shop && !bound && (trucks.length > 0 || truck !== ""); const askCrew = shop && (crew.length > 0 || who !== "");
  const keep = (list: ReadonlyArray<readonly [string, string]>, id: string, name: string) => (id && !list.some(([x]) => x === id) ? [[id, name] as const, ...list] : list);
  // S115: money in that was really a customer's payment or advance becomes one, and comes off their due.
  const mayPay = shop && e.type === "income" && Boolean(e.accountId) && !tagsOf(e.tags).some((x) => /^(bkg|job|crop|site|work|fee|dairy|girvi|patti):/.test(x));
  // Money taken from a customer but written as given (or the other way) makes the due wrong twice over: it can be turned round here.
  const mayTurn = isBusiness(w.profile) && (e.type === "lend" || e.type === "lend_repayment") && Boolean(e.borrowLendId) && !w.staffIds.has(e.borrowLendId ?? "") && tagsOf(e.tags).every((x) => x === "book:shop" || /^(prof|cust|veh):/.test(x));
  const fields: Field[] = [
    { k: "amount", label: t("Amount (₹)", "Kitna (₹)", "कितना (₹)"), type: "money" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today },
    ...(mayTurn ? [{ k: "way", label: t("Which way?", "Kisne diya?", "किसने दिया?"), type: "select" as const, wide: true, options: [["lend_repayment", t("They paid me (payment or advance)", "Unhone mujhe diya (paisa ya advance)", "उन्होंने मुझे दिया (पैसा या एडवांस)")], ["lend", t("I gave them (udhaar)", "Maine unhe diya (udhaar)", "मैंने उन्हें दिया (उधार)")]] as const }] : []),
    ...(mayTurn && !e.accountId ? [{ k: "account", label: word(w.lang, "account"), type: "account" as const, wide: true, show: (v: Record<string, string>) => v.way !== e.type }] : []),
    ...(mayPay ? [{ k: "payer", label: t("Customer's payment or advance?", "Kisi customer ka paisa ya advance hai?", "किसी ग्राहक का पैसा या एडवांस है?"), type: "party" as const, kind: "customer" as const, optional: true, hint: t("Choose the name and it is cut from their balance.", "Naam chuno, unke baaki se kat jayega.", "नाम चुनें, उनके बाकी से कट जाएगा।") }] : []),
    ...(e.accountId ? [{ k: "account", label: word(w.lang, "account"), type: "account" as const, wide: true }] : []),
    ...(flow ? [{ k: "category", label: word(w.lang, "forWhat"), type: "select" as const, options: [[TYPED, word(w.lang, "ownKind")] as const, ...own, ...options], optional: true, wide: true }, { k: "typed", label: word(w.lang, "ownKindName"), wide: true, show: (v: Record<string, string>) => v.category === TYPED }] : []),
    ...(askTruck ? [{ k: "truck", label: word(w.lang, "vehicle"), type: "select" as const, options: keep(trucks, truck, truck), optional: true }] : []),
    ...(askCrew ? [{ k: "who", label: t("Driver or staff", "Driver ya staff", "ड्राइवर या स्टाफ़"), type: "select" as const, options: keep(crew, who, w.people.find((p) => p.id === who)?.name ?? t("As it is", "Jaisa hai", "जैसा है")), optional: true }] : []),
    { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true },
  ];
  return <ActionForm fields={fields} onDone={onDone} start={{ amount: paiseText(e.amount), date: dayOf(e.occurredAt), account: e.accountId ?? "", category: e.categoryId ?? "", note: e.note ?? "", truck, who, way: e.type }} onSave={async (v) => {
    const amount = rupeesToPaise(v.amount ?? "");
    if (!amount) return word(w.lang, "pAmount");
    if (v.category === TYPED && (!(v.typed ?? "").trim() || (v.typed ?? "").includes("/"))) return word(w.lang, "pKind");
    const kind = v.category === TYPED && flow ? await w.addCategory(v.typed ?? "", pack, flow) : v.category;
    if (kind === null) return word(w.lang, "failed");
    const id = crypto.randomUUID();
    const payer = mayPay && v.payer ? await partyId(w, v.payer, "customer") : "";
    if (payer === null) return word(w.lang, "failed");
    const ok = payer ? await w.push(asPayment(e, payer, { id, now: new Date().toISOString(), today: w.today }, { amount, accountId: v.account, note: v.note ?? "", day: v.date ?? w.today })) : await w.push(editItems(e, { amount, ...(mayTurn && v.way && v.way !== e.type ? { type: v.way } : {}), ...(e.accountId || (mayTurn && v.way !== e.type) ? { accountId: v.account } : {}), ...(e.borrowLendId ? { borrowLendId: e.borrowLendId } : {}), ...(kind ? { categoryId: kind } : {}), note: v.note ?? "", day: v.date ?? w.today, ...(askTruck || askCrew ? { tags: retag(e.tags, { vehicleId: askTruck ? v.truck ?? "" : truck, staffId: askCrew ? v.who ?? "" : who, category: categoryName(kind) ?? null, wasCategory: categoryName(e.categoryId) ?? null }) } : {}) }, { id, now: new Date().toISOString(), today: w.today, oldDay: dayOf(e.occurredAt) }));
    if (!ok) return word(w.lang, "failed");
    // Its photos are kept under the entry's id: they follow it.
    if (hasPhotos(w.file("photos.json"), [e.id])) await w.change("photos.json", (f) => movePhotos(f, [[e.id, id]]));
    return null;
  }} />;
}

export function AccountsPage({ title, api }: { title: string; api: AccountApi }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"add" | "move" | { id: string; name: string; type?: string; institutionName?: string }>();
  const sum = (list: ReadonlyArray<{ currentBalance: number }>) => list.reduce((s, a) => s + (Number(a.currentBalance) || 0), 0); const mine = w.accounts.filter((a) => !a.driverId); const saved = savedIn(mine); const pockets = w.accounts.filter((a) => a.driverId);
  return (
    <div className="grid gap-4">
      <Heading title={title} action={<div className="flex gap-2">{w.accounts.length > 1 ? <button type="button" onClick={() => show("move")} className={button}><ArrowLeftRight aria-hidden="true" className="size-4 text-muted" />{t("Transfer", "Transfer", "ट्रांसफ़र")}</button> : null}<button type="button" onClick={() => show("add")} className={primary}><Plus aria-hidden="true" className="size-4" />{t("Add", "Jodo", "जोड़ें")}</button></div>} />
      <Tiles list={[[t("With me", "Mere paas", "मेरे पास"), rs(sum(atHand(mine)))], ...(saved.length > 0 ? [[t("In FD / RD and savings", "FD / RD aur bachat me", "एफ़डी / आरडी और बचत में"), rs(sum(saved))] as [string, string]] : []), ...(pockets.length > 0 ? [[t("With drivers", "Driver ke paas", "ड्राइवर के पास"), rs(sum(pockets))] as [string, string], [t("In all", "Kul", "कुल"), rs(sum(w.accounts))] as [string, string]] : [])]} />
      <Panel>{mine.length === 0 ? <p className="py-3 text-sm text-muted">{t("No account yet. Add Cash first.", "Abhi koi account nahi. Pehle Cash jodo.", "अभी कोई खाता नहीं। पहले नकद जोड़ें।")}</p> : <ul>{mine.map((a) => (
        <li key={a.id} className="flex items-center gap-3 border-t border-hairline py-2 text-sm first:border-0"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><Open kind="account" id={a.id}>{a.name}</Open><span className="block text-xs text-muted">{a.institutionName || typeName(t, a.type)}</span></span><span className="tabular-nums">{rs(Number(a.currentBalance) || 0)}</span>
          <button type="button" onClick={() => show({ id: a.id, name: a.name, type: a.type, institutionName: a.institutionName })} aria-label={`${t("Edit", "Badlo", "बदलें")}: ${a.name}`} className={`${small} !px-2.5`}><Pencil aria-hidden="true" className="size-3.5" /></button></li>
      ))}</ul>}</Panel>
      {pockets.length > 0 ? <Panel title={t("Money with drivers", "Driver ke paas paisa", "ड्राइवर के पास पैसा")}><ul>{pockets.map((a) => <li key={a.id} className="flex items-center gap-3 border-t border-hairline py-2 text-sm first:border-0"><span className="min-w-0 flex-1"><Open kind="person" id={a.driverId ?? ""}>{w.people.find((p) => p.id === a.driverId)?.name ?? a.name}</Open></span><span className="tabular-nums">{rs(Number(a.currentBalance) || 0)}</span><Open kind="account" id={a.id}>{t("Book", "Khata", "खाता")}</Open></li>)}</ul></Panel> : null}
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

/** S119: someone new, or someone here already, with what was already owed on the day the books were started. */
export function PersonForm({ person, onDone }: { person?: OParty; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const made = useRef<{ name: string; id: string } | null>(null); const shop = isBusiness(w.profile);
  const has = (v: Record<string, string>) => Boolean(person) || (v.old ?? "").trim() !== "";
  const fields: Field[] = [
    ...(person ? [] : [{ k: "name", label: word(w.lang, "person"), wide: true }, { k: "phone", label: t("Phone", "Phone", "फ़ोन"), type: "phone" as const, optional: true, wide: true }]),
    { k: "side", label: t("Who owes whom?", "Kisko dena hai?", "किसको देना है?"), type: "select", wide: true, options: [["get", shop ? t("Customer: they pay me", "Customer: ye mujhe dete hain", "ग्राहक: ये मुझे देते हैं") : t("They pay me", "Ye mujhe denge", "ये मुझे देंगे")], ["give", shop ? t("Supplier or creditor: I pay them", "Supplier ya lenedaar: main inhe deta hoon", "सप्लायर या लेनदार: मैं इन्हें देता हूँ") : t("I pay them", "Main inhe dunga", "मैं इन्हें दूँगा")]] },
    { k: "old", label: t("Old balance till now (₹)", "Purana baaki, ab tak ka (₹)", "पुराना बाकी, अब तक का (₹)"), type: "money", wide: true, optional: !person, hint: t("What was already owed before you started here. It is not counted as a new sale.", "Jo pehle se baaki tha. Ye nayi bikri mein nahi ginega.", "जो पहले से बाकी था। यह नई बिक्री में नहीं गिनेगा।") },
    { k: "date", label: t("As on", "Kis din tak ka", "किस दिन तक का"), type: "date", wide: true, max: w.today, show: has },
  ];
  return <ActionForm fields={fields} onDone={onDone} label={person ? undefined : word(w.lang, "addBtn")} start={{ date: w.today, side: person?.partyType === "supplier" ? "give" : "get" }} onSave={async (v) => {
    const typed = (v.old ?? "").trim(); const amount = typed === "" || Number(typed) === 0 ? 0 : rupeesToPaise(typed); const give = v.side === "give";
    if (amount === null || (person && !amount)) return word(w.lang, "pAmount");
    const name = (v.name ?? "").trim(); if (!person && name.length < 2) return word(w.lang, "pPerson");
    // A second press after a lost answer goes on with the person already made.
    if (!person && made.current?.name !== name) { const id = await w.addParty(name, (v.phone ?? "").trim(), give && shop ? "supplier" : "customer"); if (!id) return word(w.lang, "failed"); made.current = { name, id }; }
    const id = person?.id ?? made.current?.id ?? "";
    if (!amount) return null;
    if (w.entries.some((e) => e.borrowLendId === id && isOldDue(e))) return t("Their old balance is already written. Open their page and correct that entry.", "Inka purana baaki pehle se likha hai. Inka page kholkar wahi entry sahi karo.", "इनका पुराना बाकी पहले से लिखा है। इनका पेज खोलकर वही एंट्री सही करें।");
    return (await w.add({ type: give ? "borrow" : "lend", amount, borrowLendId: id, note: t("Old balance", "Purana baaki", "पुराना बाकी"), tags: [...(shop ? ["book:shop"] : []), OLD_DUE] }, v.date)) ? null : word(w.lang, "failed");
  }} />;
}

/** On a person's page, until it is written once. */
export function OldBalance({ person }: { person: OParty }) {
  const w = useWork(); const t = useSay(); const [open, setOpen] = useState(false); const title = t("Add old balance", "Purana baaki jodo", "पुराना बाकी जोड़ें");
  if (w.entries.some((e) => e.borrowLendId === person.id && isOldDue(e))) return null;
  return <><button type="button" onClick={() => setOpen(true)} className={button}>{title}</button>{open ? <Sheet title={`${title}: ${person.name}`} onClose={() => setOpen(false)}><PersonForm person={person} onDone={() => setOpen(false)} /></Sheet> : null}</>;
}

/** Edit and delete for one entry, shown inside its open row. */
export function EditButton({ e }: { e: WEntry }) {
  const w = useWork(); const [open, setOpen] = useState(false);
  return <><button type="button" onClick={() => setOpen(true)} className={small}><Pencil aria-hidden="true" className="size-3.5" />{word(w.lang, "edit")}</button>
    {open ? <Sheet title={`${word(w.lang, "edit")}: ${typeWord(w.lang, e.type)}`} onClose={() => setOpen(false)}><EditEntryForm e={e} onDone={() => setOpen(false)} /></Sheet> : null}</>;
}
