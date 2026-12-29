"use client";

/** The money of one trip, written (S122): all its costs, whoever paid each; what the customer paid, to whom; and the day it was over. */
import { useState } from "react";
import { Plus, X } from "lucide-react";

import { tripPayNote } from "@/lib/app/business";
import { categoryId, categoryLabel } from "@/lib/app/categories";
import { tripDays } from "@/lib/app/core/tripBook";
import { costPlans, type CostRow, type TripRef } from "@/lib/app/driverCash";
import { ownerOf } from "@/lib/app/photos";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { word } from "@/lib/app/words";
import type { Planned } from "@/lib/app/writes";
import { button, primary } from "./details";
import { left, usePocket, useTogether } from "./driver";
import { field } from "./entry";
import { PhotoPick } from "./photos";
import { AccountOptions } from "./pieces";
import { ActionForm, rs, useSay, useWork, type StaffRow } from "./work";

const BHATTA = "Vehicle / Driver daily allowance"; const OTHER = "Other Expense";
interface Row { key: string; category: string; /** A name of the person's own, for something not on the list. */ own?: string; amount: string; /** Daily money: so much a day, for so many days. */ perDay?: string; days?: string; staffId?: string; note: string; by: string; files: File[] }
const row = (key: string, category: string, more: Partial<Row> = {}): Row => ({ key, category, amount: "", note: "", by: "", files: [], ...more });

/** All of a trip's costs in one go, as the driver tells them when he is back. */
export function CostsForm({ trip, driver, khalasi, days, date, onDone }: { trip: TripRef; driver: StaffRow | null; khalasi: { id: string; name: string } | null; days: number; date: string; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const send = useTogether(); const pocket = usePocket(driver?.id ?? "-");
  const count = String(Math.max(1, days));
  const [rows, setRows] = useState<Row[]>(() => [
    row("material", "Shop expenses / Stock purchase"), row("diesel", "Vehicle / Diesel & fuel"), row("toll", "Vehicle / Toll"),
    row("driver", BHATTA, { perDay: "", days: count, staffId: driver?.id ?? "" }), row("khalasi", BHATTA, { perDay: "", days: count, staffId: khalasi?.id ?? "" }),
    row("loading", "Vehicle / Loading & unloading"), row("kanta", "Vehicle / Weighbridge - dharam kanta"), row("repair", "Vehicle / Repair & service"), row("own1", OTHER, { own: "" }),
  ]);
  const [who, setWho] = useState(driver ? pocket?.id ?? `drv:${driver.id}` : ""); const [day, setDay] = useState(date > w.today ? w.today : date);
  const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const typed = (v: string) => (v.trim() === "" ? 0 : rupeesToPaise(v) ?? -1);
  const paise = (r: Row): number => {
    if (r.perDay === undefined) return typed(r.amount);
    const each = typed(r.perDay); const n = Number((r.days ?? "").trim());
    return each <= 0 ? each : Number.isFinite(n) && n > 0 && n <= 400 ? Math.round(each * n) : -1;
  };
  // S154: a cost keeps the answer it was written with: "who paid" changed above no longer changes the ones already written.
  const set = (key: string, p: Partial<Row>) => { setMsg(null); setRows((all) => all.map((r) => { if (r.key !== key) return r; const next = { ...r, ...p }; return next.by === "" && paise(next) > 0 && who !== "" ? { ...next, by: who } : next; })); };
  const name = (r: Row): string => (r.key === "material" ? t("Material bought / loading money", "Maal kharida", "माल ख़रीदा") : r.key === "driver" ? t(`${driver?.name ?? "Driver"}'s daily money`, `${driver?.name ?? "Driver"} ka roz ka kharcha`, `${driver?.name ?? "ड्राइवर"} का रोज़ का ख़र्च`)
    : r.key === "khalasi" ? t(`${khalasi?.name ?? "Khalasi"}'s daily money`, `${khalasi?.name ?? "Khalasi"} ka roz ka kharcha`, `${khalasi?.name ?? "ख़लासी"} का रोज़ का ख़र्च`) : r.own !== undefined ? r.own : categoryLabel(r.category, w.lang));
  const his = (id: string) => id !== "" && (id.startsWith("drv:") || id === pocket?.id);
  const total = rows.reduce((s, r) => s + Math.max(0, paise(r)), 0); const byHim = rows.reduce((s, r) => s + (his(r.by || who) ? Math.max(0, paise(r)) : 0), 0);
  const has = Math.round(Number(pocket?.currentBalance) || 0);
  async function save() {
    const used = rows.filter((r) => paise(r) !== 0);
    if (used.some((r) => paise(r) < 0) || total === 0) { setMsg(word(w.lang, "pAmount")); return; }
    if (used.some((r) => r.own !== undefined && !r.own.trim())) { setMsg(t("Write what the other expense was.", "Doosra kharcha kis cheez ka tha, wo likho.", "दूसरा ख़र्च किस चीज़ का था, वह लिखें।")); return; }
    if (used.some((r) => !(r.by || who))) { setMsg(word(w.lang, "pAccount")); return; }
    setBusy(true); setMsg(null);
    try {
      const ids = new Map<string, string>();
      for (const id of new Set(used.map((r) => r.by || who))) { const real = id.startsWith("drv:") ? await w.pocket(id.slice(4)) : id; if (!real) { setMsg(word(w.lang, "failed")); return; } ids.set(id, real); }
      const purse = [...ids].find(([id]) => his(id))?.[1] ?? "";
      const plans: CostRow[] = used.map((r) => ({ category: r.category, categoryId: categoryId("expense", r.category), amount: paise(r), accountId: ids.get(r.by || who) ?? "", ...(r.staffId === undefined ? {} : { staffId: r.staffId }),
        note: [r.own?.trim() ?? "", r.perDay !== undefined ? t(`${name(r)}: ₹${r.perDay} × ${r.days} days`, `${name(r)}: ₹${r.perDay} × ${r.days} din`, `${name(r)}: ₹${r.perDay} × ${r.days} दिन`) : "", r.note.trim()].filter(Boolean).join(" · ") }));
      const made = await send(costPlans(plans, ids.get(who) ?? "", trip, driver?.id ?? "", purse || "-"), day);
      if (!made) { setMsg(word(w.lang, "failed")); return; }
      // The entries are in the order of the rows that have an amount.
      let lost = false;
      for (const [i, r] of used.entries()) if (r.files.length > 0 && made[i] && (await w.photos.add(ownerOf("txn", made[i] ?? ""), r.files).catch(() => "x"))) lost = true;
      if (lost) { w.reload(); setRows((all) => all.map((r) => ({ ...r, amount: "", files: [], ...(r.perDay === undefined ? {} : { perDay: "" }) }))); setMsg(word(w.lang, "photoFail")); return; }
      w.reload(); onDone();
    } catch { setMsg(word(w.lang, "offline")); } finally { setBusy(false); }
  }
  const label = "grid min-w-0 gap-1.5 text-sm text-muted";
  const accounts = w.accounts.filter((a) => !a.driverId || a.driverId === driver?.id); const drivers = driver ? [driver] : [];
  const main = who === "" ? "" : his(who) ? driver?.name ?? "" : accounts.find((a) => a.id === who)?.name ?? "";
  return (
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (!busy) void save(); }}>
      <div className="grid grid-cols-2 gap-3">
        <label className={label}>{t("Who paid?", "Kisne diya?", "किसने दिया?")}<select value={who} onChange={(e) => { setMsg(null); setWho(e.target.value); }} className={field}><option value="">{word(w.lang, "chooseAccount")}</option><AccountOptions lang={w.lang} accounts={accounts} drivers={drivers} /></select></label>
        <label className={label}>{t("Date", "Tareekh", "तारीख")}<input type="date" value={day} max={w.today} onChange={(e) => { if (e.target.value) setDay(e.target.value); }} className={field} /></label>
      </div>
      <p className="text-xs text-muted">{t("If you paid one of these yourself, choose it under that expense.", "Koi kharcha aapne khud diya ho (jaise toll), to usi kharche ke neeche badal do.", "कोई ख़र्च आपने ख़ुद दिया हो (जैसे टोल), तो उसी ख़र्च के नीचे बदल दें।")}</p>
      <ul className="grid gap-2">{rows.map((r) => { const n = name(r) || t("Another expense", "Doosra kharcha", "दूसरा ख़र्च"); return (
        <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-2 text-sm">
          {r.own !== undefined ? <input value={r.own} onChange={(e) => set(r.key, { own: e.target.value })} aria-label={t("What was it for?", "Kis cheez ka tha?", "किस चीज़ का था?")} placeholder={t("Other: write its name", "Aur kuch: naam likho", "और कुछ: नाम लिखें")} maxLength={40} className={field} /> : <span>{n}</span>}
          {r.perDay === undefined ? <input value={r.amount} onChange={(e) => set(r.key, { amount: e.target.value })} aria-label={n} placeholder="₹" inputMode="decimal" className={`${field} text-right tabular-nums`} />
            : <input value={r.perDay} onChange={(e) => set(r.key, { perDay: e.target.value })} aria-label={`${n}: ${t("a day", "ek din ka", "एक दिन का")}`} placeholder={t("₹ a day", "₹ ek din", "₹ एक दिन")} inputMode="decimal" className={`${field} text-right tabular-nums`} />}
          {r.perDay !== undefined && typed(r.perDay) > 0 ? <span className="col-span-2 flex items-center justify-end gap-2 text-muted"><span>× </span><input value={r.days ?? ""} onChange={(e) => set(r.key, { days: e.target.value })} aria-label={`${n}: ${t("days", "din", "दिन")}`} inputMode="decimal" className={`${field} !w-16 text-center`} /><span>{t("days", "din", "दिन")} = <b className="tabular-nums text-foreground">{formatRupees(Math.max(0, paise(r)))}</b></span></span> : null}
          {paise(r) > 0 ? <span className="col-span-2 flex flex-wrap items-center gap-2"><select value={r.by} onChange={(e) => set(r.key, { by: e.target.value })} aria-label={`${n}: ${t("who paid", "kisne diya", "किसने दिया")}`} className={`${field} !w-auto flex-1 basis-36`}><option value="">{main ? t(`Paid by: ${main}`, `Diya: ${main}`, `दिया: ${main}`) : word(w.lang, "chooseAccount")}</option><AccountOptions lang={w.lang} accounts={accounts.filter((a) => a.id !== who)} drivers={drivers.filter((d) => who !== `drv:${d.id}`)} /></select>
            <input value={r.note} onChange={(e) => set(r.key, { note: e.target.value })} aria-label={`${n}: ${word(w.lang, "note")}`} placeholder={word(w.lang, "note")} maxLength={100} className={`${field} !w-auto flex-1 basis-32`} /><PhotoPick icon files={r.files} onFiles={(files) => set(r.key, { files })} label={`${word(w.lang, "addPhoto")}: ${n}`} /></span> : null}
          {r.own !== undefined && r.key !== "own1" ? <button type="button" onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))} className="col-span-2 flex min-h-9 w-fit items-center gap-1 text-xs text-muted"><X aria-hidden="true" className="size-3.5" />{word(w.lang, "removeLoad")}</button> : null}
        </li>); })}</ul>
      <button type="button" onClick={() => setRows((all) => [...all, row(`own${Date.now()}`, OTHER, { own: "" })])} className={`${button} w-fit`}><Plus aria-hidden="true" className="size-4 text-muted" />{t("Add another expense", "Ek aur kharcha jodo", "एक और ख़र्च जोड़ें")}</button>
      <div className="grid gap-1.5 rounded-xl border border-hairline-strong px-3 py-2.5 text-sm"><p className="flex justify-between gap-3"><span className="text-muted">{t("Total spent", "Kul kharch", "कुल ख़र्च")}</span><b className="tabular-nums">{formatRupees(total)}</b></p>
        {total - byHim > 0 && byHim > 0 ? <p className="flex justify-between gap-3"><span className="text-muted">{t("Paid by you", "Aapne diya", "आपने दिया")}</span><span className="tabular-nums">{formatRupees(total - byHim)}</span></p> : null}
        {driver && byHim > 0 ? <p className="flex justify-between gap-3"><span className="text-muted">{has - byHim < 0 ? left(t, driver.name, has - byHim) : t(`Left with ${driver.name}`, `${driver.name} ke paas bachega`, `${driver.name} के पास बचेगा`)}</span><span className="tabular-nums">{formatRupees(Math.abs(has - byHim))}</span></p> : null}</div>
      {msg ? <p role="alert" className="text-sm text-red-400">{msg}</p> : null}
      <button type="submit" disabled={busy} className={`${primary} min-h-12`}>{busy ? word(w.lang, "saving") : t("Save", "Save karo", "सेव करें")}</button>
    </form>
  );
}

/** The customer paid for this trip: to the owner, or to the driver on the spot. */
export function GotForm({ trip, name, tags, duePaise, leftPaise, driver, onDone }: { trip: TripRef; name: string; /** What an income of this trip carries. */ tags: readonly string[]; /** On udhaar still. */ duePaise: number; /** Agreed, and in no entry yet. */ leftPaise: number; driver: StaffRow | null; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const send = useTogether(); const all = duePaise + leftPaise;
  const mineIs = (id: string) => id !== "" && !id.startsWith("drv:") && !w.accounts.some((a) => a.id === id && a.driverId);
  return <ActionForm onDone={onDone} start={{ amount: String(all / 100), date: w.today }} fields={[
    { k: "amount", label: t("How much (₹)", "Kitna mila (₹)", "कितना मिला (₹)"), type: "money" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today },
    { k: "account", label: t("Who got it, and where?", "Kisko mila, kahan aaya?", "किसको मिला, कहाँ आया?"), type: "account", wide: true, drivers: driver ? [driver] : [], hint: driver ? t(`Paid to ${driver.name}? Choose ${driver.name} (driver).`, `${driver.name} ko diya? ${driver.name} (driver) chuno.`, `${driver.name} को दिया? ${driver.name} (driver) चुनें।`) : undefined },
    { k: "his", label: t(`Of this, how much did ${driver?.name ?? ""} get? (₹)`, `Isme se ${driver?.name ?? ""} ko kitna mila? (₹)`, `इसमें से ${driver?.name ?? ""} को कितना मिला? (₹)`), type: "money", optional: true, quiet: true, wide: true, show: (v) => driver !== null && mineIs(v.account ?? ""), hint: t("Leave it empty if all of it came to you.", "Poora aapko mila to khaali chhodo.", "पूरा आपको मिला तो ख़ाली छोड़ें।") }]}
    below={(v) => { const p = rupeesToPaise(v.amount ?? "") ?? 0; return p > all ? (trip.customerId ? <span className="text-warning">{t(`${rs(p - all)} is more than this trip's due. It stays as ${name}'s advance.`, `${rs(p - all)} is trip ke baaki se zyada hai. Wo ${name} ka advance rahega.`, `${rs(p - all)} इस ट्रिप के बाकी से ज़्यादा है। वह ${name} का एडवांस रहेगा।`)}</span> : null) : p > 0 && p < all ? <span>{t("Still to come", "Phir bhi baaki", "फिर भी बाकी")}: {rs(all - p)}</span> : null; }}
    onSave={async (v) => {
      const p = rupeesToPaise(v.amount ?? "") ?? 0; if (p <= 0) return word(w.lang, "pAmount");
      if (!trip.customerId && p > all) return t(`Only ${rs(all)} is due.`, `Sirf ${rs(all)} baaki hai.`, `सिर्फ़ ${rs(all)} बाकी है।`);
      const his = driver && mineIs(v.account ?? "") && (v.his ?? "").trim() !== "" ? rupeesToPaise(v.his ?? "") ?? -1 : 0; if (his < 0 || his >= p) return word(w.lang, "pHis");
      const account = (v.account ?? "").startsWith("drv:") ? await w.pocket((v.account ?? "").slice(4)) : v.account; if (!account) return word(w.lang, "failed");
      const pocket = his > 0 && driver ? await w.pocket(driver.id) : ""; if (pocket === null || (his > 0 && !pocket)) return word(w.lang, "failed");
      // What is on udhaar comes down first; freight in no entry yet becomes the trip's income; anything over is the customer's advance. S154: across the owner's part, then the driver's.
      let due = duePaise; let left = leftPaise;
      const plans: Planned[] = [{ amount: p - his, accountId: account }, { amount: his, accountId: pocket || "" }].filter((h) => h.amount > 0).flatMap((h) => {
        const fresh = Math.min(left, Math.max(0, h.amount - due)); const khata = h.amount - fresh; due -= Math.min(due, khata); left -= fresh;
        return [
          ...(khata > 0 ? [{ type: "lend_repayment", amount: khata, accountId: h.accountId, borrowLendId: trip.customerId, note: tripPayNote(trip.number), tags: ["book:shop", `cust:${trip.customerId}`, `with:${trip.id}`] } as Planned] : []),
          ...(fresh > 0 ? [{ type: "income", amount: fresh, accountId: h.accountId, categoryId: categoryId("income", "Trips / Freight"), note: `Freight ${trip.number}`, tags: ["book:shop", ...tags] } as Planned] : []),
        ];
      });
      return (await send(plans, v.date ?? w.today)) ? null : word(w.lang, "failed");
    }} />;
}

/** A finished trip: the day it was over, so that a day's profit can be told. */
export function FinishForm({ start, profitPaise, onSave, onDone }: { start: string; profitPaise: number; onSave: (endDate: string) => Promise<boolean>; onDone: () => void }) {
  const w = useWork(); const t = useSay();
  return <ActionForm onDone={onDone} label={word(w.lang, "finish")} start={{ end: w.today < start ? start : w.today }} fields={[{ k: "end", label: t("Which day was it over?", "Trip kab khatam hui?", "ट्रिप कब ख़त्म हुई?"), type: "date", min: start, max: w.today < start ? start : w.today, wide: true }]}
    below={(v) => { const n = tripDays(start, v.end ?? "", false, w.today); return n > 0 ? <span className="flex items-center justify-between gap-3 rounded-xl border border-hairline-strong px-3 py-2.5 text-foreground"><span>{t(`${n} ${n === 1 ? "day" : "days"}`, `${n} din lage`, `${n} दिन लगे`)}</span><b className="tabular-nums">{rs(Math.round(profitPaise / n))} {t("a day", "har din", "हर दिन")}</b></span> : null; }}
    onSave={async (v) => ((v.end ?? "") < start ? word(w.lang, "pDates") : (await onSave(v.end ?? "")) ? null : word(w.lang, "failed"))} />;
}
