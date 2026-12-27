"use client";

/** The driver's pocket (S117): what the owner gave him, the freight he was paid, what he spent and handed back, and what stays with him for the next trip. */
import { useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ReceiptText } from "lucide-react";

import { accountBook } from "@/lib/app/books";
import { categoryId, categoryLabel } from "@/lib/app/categories";
import { costPlans, givePlan, movePlans, moveOf, settlePlans, tripCash, TRIP_COSTS, type TripRef } from "@/lib/app/driverCash";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { word } from "@/lib/app/words";
import { newItem, timeOf, type Planned } from "@/lib/app/writes";
import { button, EntryList, primary } from "./details";
import { field } from "./entry";
import { Open, Panel } from "./home";
import { ownerOf } from "@/lib/app/photos";
import { PhotoPick } from "./photos";
import { AccountOptions } from "./pieces";
import { ActionForm, Confirm, rs, Sheet, small, useSay, useSheet, useWork, type Field, type StaffRow } from "./work";

export const usePocket = (staffId: string) => { const w = useWork(); return w.accounts.find((a) => a.driverId === staffId); };
/** Several entries sent as one: all of them are written, or none is. Pressed twice, they are written once. */
function useTogether() {
  const w = useWork(); const kept = useRef<{ key: string; ids: string[] }>({ key: "", ids: [] });
  return async (plans: readonly Planned[], day: string): Promise<string[] | null> => {
    const key = JSON.stringify([plans, day]); if (kept.current.key !== key) kept.current = { key, ids: plans.map(() => crypto.randomUUID()) };
    const now = new Date().toISOString();
    const ok = await w.push(plans.map((p, i) => newItem(p, { profile: w.profile, id: kept.current.ids[i] ?? crypto.randomUUID(), at: timeOf(day, w.today, now), now })));
    return ok ? kept.current.ids : null;
  };
}
const own = (w: ReturnType<typeof useWork>) => w.accounts.filter((a) => !a.driverId);
const left = (t: ReturnType<typeof useSay>, name: string, paise: number) => (paise < 0 ? t(`You owe ${name}`, `${name} ko dena hai`, `${name} को देना है`) : t(`With ${name} now`, `Abhi ${name} ke paas`, `अभी ${name} के पास`));

/** Money given to him, for a trip or before one. */
export function GiveForm({ driver, trip, onDone }: { driver: StaffRow; trip: TripRef | null; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const send = useTogether(); const mine = own(w);
  return <ActionForm onDone={onDone} start={{ date: w.today }} fields={[
    { k: "amount", label: t("Given to him (₹)", "Kitna diya (₹)", "कितना दिया (₹)"), type: "money" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today },
    { k: "from", label: t("From which account", "Kis account se", "किस खाते से"), type: "select", wide: true, optional: mine.length !== 1, options: mine.map((a) => [a.id, a.name] as const) }, { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true }]}
    below={() => t("It is not counted as spent. It is spent when he spends it.", "Ye abhi kharch nahi ginega. Jab wo kharch karega tab ginega.", "यह अभी ख़र्च नहीं गिनेगा। जब वह ख़र्च करेगा तब गिनेगा।")}
    onSave={async (v) => {
      const amount = rupeesToPaise(v.amount ?? ""); if (!amount) return word(w.lang, "pAmount"); if (!v.from) return word(w.lang, "pAccount");
      const pocket = await w.pocket(driver.id); if (!pocket) return word(w.lang, "failed");
      return (await send([givePlan(driver, pocket, v.from, amount, trip, v.note)], v.date ?? w.today)) ? null : word(w.lang, "failed");
    }} />;
}

/** Squaring up: what he handed over, what he kept as his own, and what stays with him. */
export function SettleForm({ driver, trip, onDone }: { driver: StaffRow; trip: TripRef | null; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const send = useTogether(); const mine = own(w); const now = Math.round(Number(usePocket(driver.id)?.currentBalance) || 0);
  const p = (x: string | undefined) => ((x ?? "").trim() === "" ? 0 : rupeesToPaise(x ?? "") ?? -1); const money = (v: Record<string, string>, k: string) => (Number((v[k] ?? "").replace(/,/g, "")) > 0);
  const pick = (k: string, label: string, by: string): Field => ({ k, label, type: "select", wide: true, optional: mine.length !== 1, options: mine.map((a) => [a.id, a.name] as const), show: (v) => money(v, by) });
  return <>
    <p className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5 text-sm"><span className="text-muted">{left(t, driver.name, now)}</span><b className="tabular-nums">{formatRupees(Math.abs(now))}</b></p>
    <ActionForm onDone={onDone} start={{ date: w.today }} fields={[
      ...(now > 0 ? [{ k: "returned", label: t("He gave back to me (₹)", "Mujhe wapas diya (₹)", "मुझे वापस दिया (₹)"), type: "money" as const, optional: true, wide: true, hint: t("Cash, or sent to your bank or UPI.", "Cash diya, ya bank ya UPI mein bheja.", "नकद दिया, या बैंक या यूपीआई में भेजा।") }, pick("to", t("It came into", "Kis account mein aaya", "किस खाते में आया"), "returned"),
        { k: "bhatta", label: t("He kept: allowance (₹)", "Usne rakha: bhatta (₹)", "उसने रखा: भत्ता (₹)"), type: "money" as const, optional: true }, { k: "salary", label: t("He kept: salary (₹)", "Usne rakha: tankhwah (₹)", "उसने रखा: तनख्वाह (₹)"), type: "money" as const, optional: true }] : []),
      ...(now < 0 ? [{ k: "given", label: t("I paid him (₹)", "Maine use diya (₹)", "मैंने उसे दिया (₹)"), type: "money" as const, optional: true, wide: true, hint: t("He spent more than he had: this is his own money.", "Usne apne paas se zyada kharch kiya, ye uska apna paisa hai.", "उसने अपने पास से ज़्यादा ख़र्च किया, यह उसका अपना पैसा है।") }, pick("from", t("From which account", "Kis account se", "किस खाते से"), "given")] : []),
      { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today, wide: true }]}
      below={(v) => { const after = now - Math.max(0, p(v.returned)) - Math.max(0, p(v.bhatta)) - Math.max(0, p(v.salary)) + Math.max(0, p(v.given)); return <span className="flex items-center justify-between gap-3 rounded-xl border border-hairline-strong px-3 py-2.5 text-foreground"><span>{after < 0 ? left(t, driver.name, after) : after === 0 ? t("All clear", "Hisaab saaf", "हिसाब साफ़") : t("Stays with him for the next trip", "Agli trip ke liye uske paas rahega", "अगली ट्रिप के लिए उसके पास रहेगा")}</span><b className="tabular-nums">{formatRupees(Math.abs(after))}</b></span>; }}
      onSave={async (v) => {
        const s = { returned: p(v.returned), bhatta: p(v.bhatta), salary: p(v.salary), given: p(v.given) };
        if (Object.values(s).some((x) => x < 0)) return word(w.lang, "pAmount");
        if (s.returned + s.bhatta + s.salary > Math.max(0, now)) return `${t("He has only", "Uske paas sirf itna hai", "उसके पास सिर्फ़ इतना है")}: ${formatRupees(Math.max(0, now))}`;
        if (s.returned + s.bhatta + s.salary + s.given === 0) return t("Write at least one amount, or close this: the money stays with him by itself.", "Kam se kam ek rakam likho, ya band kar do: paisa apne aap uske paas rahega.", "कम से कम एक रकम लिखें, या बंद कर दें: पैसा अपने आप उसके पास रहेगा।");
        if ((s.returned > 0 && !v.to) || (s.given > 0 && !v.from)) return word(w.lang, "pAccount");
        const pocket = await w.pocket(driver.id); if (!pocket) return word(w.lang, "failed");
        return (await send(settlePlans(driver, pocket, { ...s, to: v.to ?? "", from: v.from ?? "", vehicleId: driver.vehicleId }, trip), v.date ?? w.today)) ? null : word(w.lang, "failed");
      }} />
  </>;
}

/** All of a trip's costs in one go, as he tells them when he is back. */
export function CostsForm({ trip, driver, date, onDone }: { trip: TripRef; driver: StaffRow | null; date: string; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const send = useTogether(); const pocket = usePocket(driver?.id ?? "-");
  const [v, setV] = useState<Record<string, string>>({}); const [notes, setNotes] = useState<Record<string, string>>({}); const [files, setFiles] = useState<Record<string, File[]>>({}); const [who, setWho] = useState(driver ? pocket?.id ?? `drv:${driver.id}` : ""); const [day, setDay] = useState(date > w.today ? w.today : date);
  const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const paise = (c: string) => ((v[c] ?? "").trim() === "" ? 0 : rupeesToPaise(v[c] ?? "") ?? -1); const total = TRIP_COSTS.reduce((s, c) => s + Math.max(0, paise(c)), 0);
  const has = Math.round(Number(pocket?.currentBalance) || 0); const byDriver = who !== "" && (who.startsWith("drv:") || who === pocket?.id);
  async function save() {
    if (TRIP_COSTS.some((c) => paise(c) < 0) || total === 0) { setMsg(word(w.lang, "pAmount")); return; }
    if (!who) { setMsg(word(w.lang, "pAccount")); return; }
    setBusy(true); setMsg(null);
    try {
      const account = who.startsWith("drv:") ? await w.pocket(who.slice(4)) : who;
      const ids = account ? await send(costPlans(TRIP_COSTS.map((c) => ({ category: c, categoryId: categoryId("expense", c), amount: paise(c), note: notes[c] ?? "" })), account, trip, driver?.id ?? ""), day) : null;
      if (!ids) { setMsg(word(w.lang, "failed")); return; }
      // The entries are in the order of the rows that have an amount.
      let lost = false; const written = TRIP_COSTS.filter((c) => paise(c) > 0);
      for (const [i, c] of written.entries()) if ((files[c] ?? []).length > 0 && ids[i] && (await w.photos.add(ownerOf("txn", ids[i] ?? ""), files[c] ?? []).catch(() => "x"))) lost = true;
      if (lost) { w.reload(); setV({}); setFiles({}); setMsg(word(w.lang, "photoFail")); return; }
      w.reload(); onDone();
    } catch { setMsg(word(w.lang, "offline")); } finally { setBusy(false); }
  }
  const label = "grid min-w-0 gap-1.5 text-sm text-muted";
  return (
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (!busy) void save(); }}>
      <div className="grid grid-cols-2 gap-3">
        <label className={label}>{t("Who spent it?", "Kisne kharch kiya?", "किसने ख़र्च किया?")}<select value={who} onChange={(e) => { setMsg(null); setWho(e.target.value); }} className={field}><option value="">{word(w.lang, "chooseAccount")}</option><AccountOptions lang={w.lang} accounts={w.accounts.filter((a) => !a.driverId || a.driverId === driver?.id)} drivers={driver ? [driver] : []} /></select></label>
        <label className={label}>{t("Date", "Tareekh", "तारीख")}<input type="date" value={day} max={w.today} onChange={(e) => { if (e.target.value) setDay(e.target.value); }} className={field} /></label>
      </div>
      <ul className="grid gap-2">{TRIP_COSTS.map((c) => { const name = c.startsWith("Shop") ? t("Material bought / loading money", "Maal kharida", "माल ख़रीदा") : c === "Other Expense" ? t("Other", "Aur kuch", "और कुछ") : categoryLabel(c, w.lang === "hi"); return (
        <li key={c} className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-2 text-sm"><span>{name}</span><input value={v[c] ?? ""} onChange={(e) => { setMsg(null); setV({ ...v, [c]: e.target.value }); }} aria-label={name} placeholder="₹" inputMode="decimal" className={`${field} text-right tabular-nums`} />
          {paise(c) > 0 ? <span className="col-span-2 flex flex-wrap items-center gap-2"><input value={notes[c] ?? ""} onChange={(e) => setNotes({ ...notes, [c]: e.target.value })} aria-label={`${name}: ${word(w.lang, "note")}`} placeholder={word(w.lang, "note")} maxLength={100} className={`${field} !w-auto flex-1 basis-32`} /><PhotoPick icon files={files[c] ?? []} onFiles={(f) => setFiles({ ...files, [c]: f })} label={`${word(w.lang, "addPhoto")}: ${name}`} /></span> : null}</li>); })}</ul>
      <div className="grid gap-1.5 rounded-xl border border-hairline-strong px-3 py-2.5 text-sm"><p className="flex justify-between gap-3"><span className="text-muted">{t("Total spent", "Kul kharch", "कुल ख़र्च")}</span><b className="tabular-nums">{formatRupees(total)}</b></p>
        {byDriver && driver ? <p className="flex justify-between gap-3"><span className="text-muted">{has - total < 0 ? left(t, driver.name, has - total) : t(`Left with ${driver.name}`, `${driver.name} ke paas bachega`, `${driver.name} के पास बचेगा`)}</span><span className="tabular-nums">{formatRupees(Math.abs(has - total))}</span></p> : null}</div>
      {msg ? <p role="alert" className="text-sm text-red-400">{msg}</p> : null}
      <button type="submit" disabled={busy} className={`${primary} min-h-12`}>{busy ? word(w.lang, "saving") : t("Save", "Save karo", "सेव करें")}</button>
    </form>
  );
}

/** On a trip: his account for this trip, from what he brought to what is left. */
export function TripDriver({ driver, trip, date, open, onOpen }: { driver: StaffRow | null; trip: TripRef; date: string; open: "give" | "settle" | "costs" | null; onOpen: (s: "give" | "settle" | "costs" | null) => void }) {
  const w = useWork(); const t = useSay(); const pocket = usePocket(driver?.id ?? "-");
  const c = pocket ? tripCash(w.entries, pocket.id, trip.id, Math.round(Number(pocket.currentBalance) || 0)) : null; const close = () => onOpen(null);
  const line = "flex justify-between gap-3 border-t border-hairline py-2.5 text-sm first:border-0";
  const rows: Array<[string, number, "+" | "−" | ""]> = c ? ([
    [c.beforePaise < 0 ? t("Owed to him from before", "Pehle ka use dena tha", "पहले का उसे देना था") : t("Left with him from before", "Pehle ka bacha hua", "पहले का बचा हुआ"), Math.abs(c.beforePaise), c.beforePaise < 0 ? "−" : ""],
    [t("Given by me", "Maine diya", "मैंने दिया"), c.givenPaise, "+"], [t("Freight he received", "Bhaada usko mila", "भाड़ा उसको मिला"), c.freightPaise, "+"], [t("Spent on this trip", "Is trip mein kharch", "इस ट्रिप में ख़र्च"), c.spentPaise, "−"],
    [t("Kept as his pay", "Apni tankhwah ya bhatta rakha", "अपनी तनख्वाह या भत्ता रखा"), c.keptPaise, "−"], [t("Given back to me", "Mujhe wapas diya", "मुझे वापस दिया"), c.returnedPaise, "−"], [t("Outside this trip", "Is trip ke alawa", "इस ट्रिप के अलावा"), Math.abs(c.otherPaise), c.otherPaise < 0 ? "−" : "+"],
  ] as Array<[string, number, "+" | "−" | ""]>).filter(([, p]) => p !== 0) : [];
  return (
    <>
      {driver ? <Panel title={t(`${driver.name}'s money`, `${driver.name} ka hisaab`, `${driver.name} का हिसाब`)}>
        {c ? <dl>{rows.map(([l, p, s]) => <div key={l} className={line}><dt className="text-muted">{l}</dt><dd className="tabular-nums">{s ? `${s} ` : ""}{formatRupees(p)}</dd></div>)}
          <div className={`${line} text-base font-semibold`}><dt>{left(t, driver.name, c.nowPaise)}</dt><dd className={`tabular-nums ${c.nowPaise < 0 ? "text-warning" : ""}`}>{formatRupees(Math.abs(c.nowPaise))}</dd></div></dl>
          : <p className="py-2 text-sm text-muted">{t("Money you give him, the freight he is paid and what he spends will add up here.", "Jo paisa aap doge, jo bhaada use milega aur jo wo kharch karega, sab yahan judega.", "जो पैसा आप देंगे, जो भाड़ा उसे मिलेगा और जो वह ख़र्च करेगा, सब यहाँ जुड़ेगा।")}</p>}
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => onOpen("costs")} className={primary}><ReceiptText aria-hidden="true" className="size-4" />{t("Write his expenses", "Uske kharche likho", "उसके ख़र्च लिखें")}</button><button type="button" onClick={() => onOpen("give")} className={button}><ArrowUpRight aria-hidden="true" className="size-4 text-muted" />{t("Give money", "Paisa do", "पैसा दें")}</button>
          {c && c.nowPaise !== 0 ? <button type="button" onClick={() => onOpen("settle")} className={button}><ArrowDownLeft aria-hidden="true" className="size-4 text-muted" />{t("Settle", "Hisaab karo", "हिसाब करें")}</button> : null}</div>
      </Panel> : null}
      {open === "costs" ? <Sheet title={`${t("Trip expenses", "Trip ke kharche", "ट्रिप के ख़र्च")}: ${trip.number}`} onClose={close}><CostsForm trip={trip} driver={driver} date={date} onDone={close} /></Sheet> : null}
      {open === "give" && driver ? <Sheet title={t(`Money to ${driver.name}`, `${driver.name} ko paisa`, `${driver.name} को पैसा`)} onClose={close}><GiveForm driver={driver} trip={trip} onDone={close} /></Sheet> : null}
      {open === "settle" && driver ? <Sheet title={t(`Settle with ${driver.name}`, `${driver.name} se hisaab`, `${driver.name} से हिसाब`)} onClose={close}><SettleForm driver={driver} trip={trip} onDone={close} /></Sheet> : null}
    </>
  );
}

/** On the driver's own page: his pocket over all trips. */
export function PocketPanel({ driver }: { driver: StaffRow }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"give" | "settle" | "move">(); const pocket = usePocket(driver.id); const now = Math.round(Number(pocket?.currentBalance) || 0);
  const pending = w.people.find((p) => p.id === driver.id)?.netPaise ?? 0; const book = pocket ? accountBook(pocket.id, w.entries, now).rows : [];
  return (
    <Panel title={t("Trip money with him", "Trip ka paisa iske paas", "ट्रिप का पैसा इसके पास")} action={pocket ? <Open kind="account" id={pocket.id}>{t("Full book", "Poora khata", "पूरा खाता")}</Open> : undefined}>
      <p className="text-sm text-muted">{left(t, driver.name, now)}</p><p className={`mt-1 text-2xl font-semibold tabular-nums ${now < 0 ? "text-warning" : ""}`}>{formatRupees(Math.abs(now))}</p>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => show("give")} className={button}>{t("Give trip money", "Trip ka paisa do", "ट्रिप का पैसा दें")}</button>{now !== 0 ? <button type="button" onClick={() => show("settle")} className={button}>{t("Settle", "Hisaab karo", "हिसाब करें")}</button> : null}</div>
      {pending > 0 ? <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-warning/10 px-3 py-2.5 text-sm"><span className="min-w-0 flex-1 basis-60">{t(`${formatRupees(pending)} given earlier is kept as advance. If it was for trips, move it here.`, `Pehle ka ${formatRupees(pending)} advance mein hai. Trip ke liye diya tha to yahan le aao.`, `पहले का ${formatRupees(pending)} एडवांस में है। ट्रिप के लिए दिया था तो यहाँ ले आएँ।`)}</span><button type="button" onClick={() => show("move")} className={small}>{t("Move to trip money", "Trip ke paise mein lao", "ट्रिप के पैसे में लाएँ")}</button></div> : null}
      {book.length > 0 ? <div className="mt-3"><EntryList lang={w.lang} title={t("Last movements", "Pichhla len-den", "पिछला लेन-देन")} first={5} entries={book.slice(0, 50).map((r) => r.entry)} right={(e, i) => <span className="block text-xs font-normal text-muted">{e.type === "transfer" ? (moveOf(e, pocket?.id ?? "") > 0 ? t("to him", "usko mila", "उसको मिला") : t("from him", "usne diya", "उसने दिया")) + " · " : ""}{t("left", "bacha", "बचा")} {rs(book[i]?.after ?? 0)}</span>} /></div> : null}
      {sheet === "give" ? <Sheet title={t(`Money to ${driver.name}`, `${driver.name} ko paisa`, `${driver.name} को पैसा`)} onClose={close}><GiveForm driver={driver} trip={null} onDone={close} /></Sheet> : null}
      {sheet === "settle" ? <Sheet title={t(`Settle with ${driver.name}`, `${driver.name} se hisaab`, `${driver.name} से हिसाब`)} onClose={close}><SettleForm driver={driver} trip={null} onDone={close} /></Sheet> : null}
      {sheet === "move" ? <Sheet title={driver.name} onClose={close}><Confirm label={t("Move to trip money", "Trip ke paise mein lao", "ट्रिप के पैसे में लाएँ")} onDone={close} text={t(`${formatRupees(pending)} leaves his advance and shows as money in his hand. Your cash and bank do not change. If it was an advance on his salary, leave it as it is.`, `${formatRupees(pending)} advance se hat kar uske haath ke paise mein aa jayega. Aapka cash aur bank nahi badlega. Agar ye tankhwah ka advance tha to rehne do.`, `${formatRupees(pending)} एडवांस से हटकर उसके हाथ के पैसे में आ जाएगा। आपका नकद और बैंक नहीं बदलेगा। अगर यह तनख्वाह का एडवांस था तो रहने दें।`)}
        onYes={async () => { const id = await w.pocket(driver.id); if (!id) return word(w.lang, "failed"); const m = movePlans(w.entries, driver, id, pending, { now: new Date().toISOString(), today: w.today, newId: () => crypto.randomUUID() }); return (m.plan ? await w.add(m.plan) : await w.push(m.items)) ? null : word(w.lang, "failed"); }} /></Sheet> : null}
    </Panel>
  );
}
