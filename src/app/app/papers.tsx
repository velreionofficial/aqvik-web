"use client";

/** A vehicle's papers (S118): when each ends, a photo of it, and one press to say it was renewed. */
import { useRef, useState } from "react";
import { Check, CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";

import { categoryId } from "@/lib/app/categories";
import { rupeesToPaise } from "@/lib/app/profiles";
import { ownerOf } from "@/lib/app/photos";
import { PAPERS, papersDue, WARN_DAYS, withRenewed, type Paper, type Vehicle } from "@/lib/app/vehicles";
import { dayWord, paperWord, word } from "@/lib/app/words";
import { Panel } from "./home";
import { PhotoPick, Photos } from "./photos";
import { ActionForm, Sheet, small, useSay, useSheet, useWork } from "./work";

/** A year on from the old date; from today when that has long passed. */
const nextYear = (old: string, today: string): string => { const from = old >= `${Number(today.slice(0, 4)) - 1}${today.slice(4)}` ? old : today; const d = new Date(`${from}T12:00:00`); d.setFullYear(d.getFullYear() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

function RenewForm({ vehicle, paper, onDone }: { vehicle: Vehicle; paper: Paper; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const [files, setFiles] = useState<File[]>([]); const old = vehicle[paper];
  // What a first try already saved: pressing Save again never writes the expense twice.
  const paidOnce = useRef(false);
  const paid = (v: Record<string, string>) => Number((v.amount ?? "").replace(/,/g, "")) > 0;
  return <>
    <div className="mb-4 grid gap-1.5 text-sm text-muted">{t("Photo of the new paper", "Naye kaagaz ki photo", "नए काग़ज़ की फ़ोटो")} ({t("optional", "zaroori nahi", "ज़रूरी नहीं")})<PhotoPick files={files} onFiles={setFiles} label={t("Add photo", "Photo lagao", "फ़ोटो लगाएँ")} /></div>
    <ActionForm onDone={onDone} start={{ until: old ? nextYear(old, w.today) : "", date: w.today }} fields={[
      { k: "until", label: t("Valid up to (new date)", "Ab kab tak chalega (nayi tareekh)", "अब कब तक चलेगा (नई तारीख)"), type: "date", wide: true, hint: old ? `${t("It was", "Pehle", "पहले")} ${dayWord(w.lang, old)}` : undefined },
      { k: "amount", label: t("What it cost (₹)", "Kitna laga (₹)", "कितना लगा (₹)"), type: "money", optional: true, hint: t("Goes into this vehicle's expenses.", "Is gaadi ke kharche mein jud jayega.", "इस गाड़ी के ख़र्च में जुड़ जाएगा।") },
      { k: "date", label: t("Paid on", "Kab diya", "कब दिया"), type: "date", max: w.today, show: paid }, { k: "account", label: word(w.lang, "account"), type: "account", wide: true, show: paid }]}
      onSave={async (v) => {
        const amount = (v.amount ?? "").trim() === "" ? 0 : rupeesToPaise(v.amount ?? "");
        if (amount === null) return word(w.lang, "pAmount");
        if ((v.until ?? "") <= w.today) return t("The new date must be after today.", "Nayi tareekh aaj ke baad ki honi chahiye.", "नई तारीख आज के बाद की होनी चाहिए।");
        if (!(await w.change("vehicles.json", (f) => withRenewed(f, vehicle.id, paper, v.until ?? "")))) return word(w.lang, "failed");
        const name = word(w.lang, paper).replace(/ (till|kab tak|कब तक)$/, "");
        if (amount > 0 && !paidOnce.current) { if (!(await w.add({ type: "expense", amount, accountId: v.account, categoryId: categoryId("expense", paper === "insuranceUntil" || paper === "taxUntil" ? "Vehicle / Insurance & road tax" : "Vehicle / Permit & challan"), note: `${name} - ${vehicle.number}`, tags: ["book:shop", `veh:${vehicle.id}`] }, v.date))) return t("The date is saved, but the expense was not. Write it as an entry.", "Tareekh save hui, par kharcha nahi. Use entry mein likho.", "तारीख सेव हुई, पर ख़र्च नहीं। उसे एंट्री में लिखें।"); paidOnce.current = true; }
        if (files.length > 0) { const bad = await w.photos.add(ownerOf("veh", vehicle.id), files, paper); if (bad) return `${t("The date is saved.", "Tareekh save ho gayi.", "तारीख सेव हो गई।")} ${bad}`; }
        return null;
      }} /></>;
}

export function PapersPanel({ vehicle }: { vehicle: Vehicle }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<Paper>(); const due = new Map(papersDue(vehicle, w.today).map((p) => [p.key, p]));
  const list = [...PAPERS].sort((a, b) => (due.get(a)?.daysLeft ?? 9e9) - (due.get(b)?.daysLeft ?? 9e9)); const owner = ownerOf("veh", vehicle.id);
  return (
    <Panel title={word(w.lang, "papers")}>
      <ul>{list.map((k) => { const p = due.get(k); const late = p !== undefined && p.daysLeft <= WARN_DAYS;
        const [Icon, colour] = !p ? [CircleAlert, "text-muted-dim"] : p.daysLeft < 0 ? [CircleAlert, "text-red-400"] : late ? [TriangleAlert, "text-warning"] : [CircleCheck, "text-emerald-400"];
        return <li key={k} className="grid gap-2 border-t border-hairline py-3 text-sm first:border-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2"><Icon aria-hidden="true" className={`size-4 shrink-0 ${colour}`} /><span className="min-w-0 flex-1 basis-32">{word(w.lang, k)}<span className={`block text-xs ${p && p.daysLeft < 0 ? "text-red-400" : "text-muted"}`}>{p ? `${dayWord(w.lang, p.date)} · ${paperWord(w.lang, p.daysLeft)}` : t("No date yet", "Tareekh nahi likhi", "तारीख नहीं लिखी")}</span></span>
            <button type="button" onClick={() => show(k)} className={late ? `${small} !border-primary !bg-primary font-medium text-black` : small}>{p ? <><Check aria-hidden="true" className="size-3.5" />{t("Renewed", "Karwa liya", "करवा लिया")}</> : t("Add date", "Tareekh daalo", "तारीख डालें")}</button></div>
          <Photos owner={owner} label={k} /></li>; })}
        <li className="grid gap-2 border-t border-hairline py-3 text-sm"><Photos owner={owner} label="" title={t("RC and other papers", "RC aur baaki kaagaz", "आरसी और बाकी काग़ज़")} /></li></ul>
      {sheet ? <Sheet title={`${word(w.lang, sheet)}: ${vehicle.number}`} onClose={close}><RenewForm vehicle={vehicle} paper={sheet} onDone={close} /></Sheet> : null}
    </Panel>
  );
}
