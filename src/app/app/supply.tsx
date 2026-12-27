"use client";

/**
 * S125: what a supply business writes besides the load itself. The trips of
 * a customer brought onto his bill for the days the owner says; what a
 * customer gives (money, diesel, a tyre); and work done with somebody
 * else's truck: his hire, what he was given, what is left.
 */
import { useMemo, useState } from "react";
import { HandCoins, Plus, X } from "lucide-react";

import { amountOf, hirePlan, lineFromTrip, type BillLineInput, type TripInput, type TripRecord } from "@/lib/app/business";
import { categoryId } from "@/lib/app/categories";
import { gavePlans, hireAfter, HIRE_TAG, hireState, ownersDue, passAccount, spanDays, tripsOnKhata, tripsPaid, type GaveKind, type Hire, type Span } from "@/lib/app/core/supplyHelp";
import { khataRows } from "@/lib/app/customerBook";
import { tagsOf } from "@/lib/app/books";
import { dayOf } from "@/lib/app/report";
import { dayWord } from "@/lib/app/words";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { newItem, removeItem, timeOf, withRecord, type Planned, type PushItem } from "@/lib/app/writes";
import { word } from "@/lib/app/words";
import { button, primary, type TripRow } from "./details";
import { field } from "./entry";
import { Open, Panel } from "./home";
import { ActionForm, chipOf, Confirm, rs, Sheet, small, useSay, useSheet, useWork, type Field, type Say, type Values } from "./work";

const label = "grid min-w-0 content-start gap-1.5 text-sm text-muted";

/* ---- trips onto a bill ---- */
/** Asks for which days the customer's hisaab is being made, shows his trips of those days, and brings the ticked ones. */
export function TripPicker({ customerId, trips, taken, vehicles, onBring }: { customerId: string; trips: readonly TripRecord[]; /** On a bill already, or on this one. */ taken: ReadonlySet<string>; vehicles: ReadonlyArray<{ id: string; number?: string }>; onBring: (lines: BillLineInput[]) => void }) {
  const w = useWork(); const t = useSay();
  const rows = useMemo(() => khataRows(w.entries), [w.entries]); const on = useMemo(() => tripsOnKhata(rows, customerId), [rows, customerId]); const paid = useMemo(() => tripsPaid(rows), [rows]);
  const paise = (x: TripRecord) => on.get(x.id) || rupeesToPaise(x.freight ?? "") || amountOf(lineFromTrip(x));
  const mine = trips.filter((x) => x.customerId === customerId && !taken.has(x.id) && x.deal !== "commission").sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const spot = mine.filter((x) => paid.has(x.id)); const open = mine.filter((x) => !paid.has(x.id));
  const within = (x: TripRecord, s: Span, a = "", b = "") => { const [f, l] = spanDays(s, w.today, a, b); return (x.date ?? "") >= f && (x.date ?? "") <= l; };
  const [span, setSpan] = useState<Span | "">(""); const [from, setFrom] = useState(`${w.today.slice(0, 7)}-01`); const [to, setTo] = useState(w.today); const [off, setOff] = useState<Record<string, boolean>>({});
  const now: Span = span || (open.some((x) => within(x, "month")) ? "month" : "all");
  const shown = open.filter((x) => within(x, now, from, to));
  // A finished trip, or one whose freight is written already, is ready; one still running waits for a tick.
  const isOn = (x: TripRecord) => off[x.id] ?? (x.status === "closed" || on.has(x.id));
  const picked = shown.filter(isOn); const total = picked.reduce((s, x) => s + paise(x), 0);
  if (mine.length === 0) return null;
  const chips: Array<[Span, string]> = [["month", t("This month", "Is mahine", "इस महीने")], ["last", t("Last month", "Pichhle mahine", "पिछले महीने")], ["all", t("All not billed", "Sab bina bill wali", "सब बिना बिल वाली")], ["dates", t("Choose dates", "Tareekh chuno", "तारीख चुनें")]];
  return (
    <div className="mt-4 grid gap-3 rounded-xl border border-primary/40 bg-primary/5 p-3 sm:p-4">
      <p className="text-sm font-medium">{t("For which days is this bill?", "Kab se kab tak ka hisaab banana hai?", "कब से कब तक का हिसाब बनाना है?")}</p>
      <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">{chips.map(([x, l]) => <button key={x} type="button" aria-pressed={now === x} onClick={() => setSpan(x)} className={`${chipOf(now === x)} min-h-11`}>{l}</button>)}</div>
      {now === "dates" ? <div className="grid grid-cols-2 gap-3 sm:max-w-md"><label className={label}>{t("From", "Kab se", "कब से")}<input type="date" value={from} max={to} onChange={(e) => { if (e.target.value) setFrom(e.target.value); }} className={field} /></label><label className={label}>{t("Up to", "Kab tak", "कब तक")}<input type="date" value={to} min={from} onChange={(e) => { if (e.target.value) setTo(e.target.value); }} className={field} /></label></div> : null}
      {shown.length === 0 ? <p className="text-sm text-muted">{t("No unbilled trip in these days.", "In dino mein bina bill wali koi trip nahi.", "इन दिनों में बिना बिल वाली कोई ट्रिप नहीं।")}</p> : <ul className="max-h-80 overflow-y-auto">{shown.map((x) => (
        <li key={x.id} className="border-t border-hairline first:border-0"><label className="flex min-h-12 items-center gap-3 py-2 text-sm"><input type="checkbox" checked={isOn(x)} onChange={(e) => setOff({ ...off, [x.id]: e.target.checked })} className="size-5 shrink-0 accent-[#22d3ee]" />
          <span className="min-w-0 flex-1"><span className="block">{dayWord(w.lang, x.date ?? "")} · {x.place || x.to}</span><span className="block text-xs text-muted">{[x.number, vehicles.find((v) => v.id === x.vehicleId)?.number ?? x.vehicle ?? "", [x.quantity, x.quantity ? x.unit : "", x.material].filter(Boolean).join(" "), x.status === "closed" ? "" : t("running", "chal rahi hai", "चल रही है")].filter(Boolean).join(" · ")}</span></span><span className="shrink-0 tabular-nums">{formatRupees(paise(x))}</span></label></li>
      ))}</ul>}
      {picked.length > 0 ? <button type="button" onClick={() => onBring(picked.map((x) => lineFromTrip(x, vehicles.find((v) => v.id === x.vehicleId)?.number ?? "", paise(x))))} className={`${primary} w-full sm:w-fit`}>{t(`Put ${picked.length} on the bill`, `${picked.length} trip bill mein lao`, `${picked.length} ट्रिप बिल में लाएँ`)} · {formatRupees(total)}</button> : null}
      <p className="text-xs text-muted">{t("Trips already on udhaar are not added to the balance a second time. You can edit or remove any load below.", "Jo trip pehle se udhaar mein hai, uska paisa dobara nahi judega. Neeche koi bhi load badal ya hata sakte ho.", "जो ट्रिप पहले से उधार में है, उसका पैसा दोबारा नहीं जुड़ेगा। नीचे कोई भी लोड बदल या हटा सकते हैं।")}</p>
      {spot.length > 0 ? <p className="text-xs text-muted">{t("Paid on the spot, so not on the bill", "Paisa usi samay mil gaya, isliye bill mein nahi", "पैसा उसी समय मिल गया, इसलिए बिल में नहीं")}: {spot.map((x) => x.number).join(", ")}</p> : null}
    </div>
  );
}

/* ---- what the customer gives ---- */
export const gaveName = (t: Say, k: GaveKind): string => ({ money: t("Money", "Paisa", "पैसा"), diesel: t("Diesel", "Diesel", "डीज़ल"), tyre: t("Tyre", "Tyre", "टायर"), other: t("Something else", "Aur kuch", "और कुछ") })[k];
export const gaveKinds = (t: Say) => (["money", "diesel", "tyre", "other"] as const).map((k) => [k, gaveName(t, k)] as const);
export const gaveFields = (t: Say, w: ReturnType<typeof useWork>, given: (v: Values) => boolean = () => true): Field[] => {
  const goods = (v: Values) => given(v) && v.what !== "money";
  return [
    { k: "own", label: t("What did they give?", "Kya diya?", "क्या दिया?"), wide: true, show: (v) => given(v) && v.what === "other" },
    { k: "qty", label: t("Litres", "Kitne litre", "कितने लीटर"), type: "number", optional: true, show: (v) => given(v) && v.what === "diesel" },
    { k: "account", label: t("Where did it come?", "Paisa kahan aaya?", "पैसा कहाँ आया?"), type: "account", wide: true, show: (v) => given(v) && v.what === "money" },
    { k: "vehicle", label: t("For which truck", "Kis gaadi ke liye", "किस गाड़ी के लिए"), type: "select", optional: true, options: w.vehicles.map((v) => [v.id, v.number] as const), show: (v) => goods(v) && w.vehicles.length > 0 },
  ];
};
/** The entries of what a customer gave, or the sentence that says what is missing. */
export function gaveItems(v: Values, o: { w: ReturnType<typeof useWork>; t: Say; customerId: string; name: string; day: string; about?: string }): PushItem[] | string {
  const { w, t } = o; const kind = (v.what || "money") as GaveKind; const paise = rupeesToPaise(v.amount ?? "") ?? 0;
  if (paise <= 0) return word(w.lang, "pAmount");
  const account = kind === "money" ? v.account ?? "" : passAccount(w.accounts.filter((a) => !a.driverId)); if (!account) return word(w.lang, "pAccount");
  if (kind === "other" && !(v.own ?? "").trim()) return t("Write what they gave.", "Kya diya, wo likho.", "क्या दिया, वह लिखें।");
  const what = kind === "other" ? (v.own ?? "").trim() : gaveName(t, kind); const note = kind === "money" ? [o.about ?? "", (v.note ?? "").trim()].filter(Boolean).join(" · ") || t("Payment received", "Paisa mila", "पैसा मिला")
    : [`${what}${(v.qty ?? "").trim() ? ` ${(v.qty ?? "").trim()} litre` : ""} ${t(`from ${o.name}`, `${o.name} ne diya`, `${o.name} ने दिया`)}`, (v.note ?? "").trim()].filter(Boolean).join(" · ");
  const now = new Date().toISOString(); const at = timeOf(o.day, w.today, now);
  return gavePlans({ kind, paise, accountId: account, customerId: o.customerId, vehicleId: v.vehicle, note, pair: crypto.randomUUID() }).map((p): PushItem => newItem({ type: p.type, amount: p.amount, accountId: p.accountId, ...(p.borrowLendId ? { borrowLendId: p.borrowLendId } : {}), ...(p.category ? { categoryId: categoryId("expense", p.category) } : {}), note: p.note, tags: p.tags } as Planned, { profile: w.profile, id: crypto.randomUUID(), at, now }));
}
/** Diesel, a tyre or other goods from a customer. Money has its own button; more than is owed stays as his advance. */
export function GaveButton({ person }: { person: { id: string; name: string } }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"gave">(); const [made, setMade] = useState<{ key: string; items: PushItem[] } | null>(null);
  const due = w.people.find((p) => p.id === person.id)?.netPaise ?? 0; const title = t("Got diesel or tyre", "Diesel ya tyre mila", "डीज़ल या टायर मिला");
  return <><button type="button" onClick={() => show("gave")} className={button}><HandCoins aria-hidden="true" className="size-4 text-muted" />{title}</button>
    {sheet ? <Sheet title={`${title}: ${person.name}`} onClose={close}><ActionForm onDone={close} start={{ what: "diesel", date: w.today }} fields={[
      { k: "what", label: t("What did they give?", "Kya diya?", "क्या दिया?"), type: "select", options: gaveKinds(t).filter(([k]) => k !== "money") }, { k: "amount", label: t("Worth (₹)", "Kitne ka (₹)", "कितने का (₹)"), type: "money" }, ...gaveFields(t, w), { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today }, { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true }]}
      below={(v) => { const p = rupeesToPaise(v.amount ?? "") ?? 0; return <span className="grid gap-1.5"><span>{t("Comes off their balance and is counted as the truck's cost. Your cash does not change.", "Unke baaki se katega aur gaadi ke kharche mein judega. Aapka cash nahi badlega.", "उनके बाकी से कटेगा और गाड़ी के ख़र्च में जुड़ेगा। आपका नकद नहीं बदलेगा।")}</span>
        {p > 0 ? <span className="flex justify-between gap-3 text-foreground"><span>{due - p < 0 ? word(w.lang, "advanceWith") : word(w.lang, "afterAll")}</span><b className="tabular-nums">{rs(Math.abs(due - p))}</b></span> : null}</span>; }}
      onSave={async (v) => {
        // Pressed again after a lost answer, it is the same entries and not two.
        const key = JSON.stringify(v); const items = made?.key === key ? made.items : gaveItems(v, { w, t, customerId: person.id, name: person.name, day: v.date ?? w.today });
        if (typeof items === "string") return items;
        setMade({ key, items });
        if (!(await w.push(items))) return word(w.lang, "failed");
        setMade(null); return null;
      }} /></Sheet> : null}</>;
}

/* ---- somebody else's truck ---- */
export const HIRED = "+hired";
/** The truck owner's part of the trip form. */
export function HiredFields({ f, set, isNew }: { f: TripInput; set: (p: Partial<TripInput>) => void; isNew: boolean }) {
  const w = useWork(); const t = useSay(); const deal = f.deal ?? "hire"; const p = (v?: string) => rupeesToPaise(v ?? "") ?? 0;
  const input = (k: "hireVehicle" | "hireOwner" | "hireAmount" | "hireNow" | "fullFreight", l: string, n = false, hint = "") => <label className={label}>{l}<input value={f[k] ?? ""} onChange={(e) => set({ [k]: k === "hireVehicle" ? e.target.value.toUpperCase() : e.target.value })} inputMode={n ? "decimal" : undefined} maxLength={60} className={field} />{hint ? <span className="text-xs">{hint}</span> : null}</label>;
  const left = p(f.freight) - p(f.hireAmount);
  return (
    <div className="col-span-full grid grid-cols-2 gap-3 rounded-xl border border-hairline-strong p-3">
      <p className="col-span-2 text-sm font-medium text-foreground">{t("Somebody else's truck", "Dusre ki gaadi", "दूसरे की गाड़ी")}</p>
      <div className="col-span-2 grid gap-2 sm:grid-cols-2">{([["hire", t("On hire", "Kiraye par", "किराये पर"), t("Customer pays me, I pay the truck owner. The rest is my profit.", "Customer mujhe dega, main gaadi maalik ko dunga. Bacha hua mera munafa.", "ग्राहक मुझे देगा, मैं गाड़ी मालिक को दूँगा। बचा हुआ मेरा मुनाफ़ा।")], ["commission", t("On commission", "Commission par", "कमीशन पर"), t("The freight is the truck owner's. Only my commission is mine.", "Bhaada gaadi maalik ka. Mera sirf commission.", "भाड़ा गाड़ी मालिक का। मेरा सिर्फ़ कमीशन।")]] as const).map(([x, l, h]) => (
        <button key={x} type="button" aria-pressed={deal === x} onClick={() => set({ deal: x })} className={`rounded-xl border px-3 py-2.5 text-left text-sm ${deal === x ? "border-primary bg-primary/10" : "border-hairline-strong text-muted"}`}><span className="block font-medium text-foreground">{l}</span><span className="block text-xs">{h}</span></button>))}</div>
      {input("hireVehicle", t("Truck number", "Gaadi number", "गाड़ी नंबर"))}{input("hireOwner", t("Truck owner or broker", "Gaadi maalik ya broker", "गाड़ी मालिक या ब्रोकर"))}
      {deal === "commission" ? input("fullFreight", t("Whole freight (₹, to remember)", "Poora bhaada (₹, yaad ke liye)", "पूरा भाड़ा (₹, याद के लिए)"), true) : input("hireAmount", t("Hire for the truck owner (₹)", "Gaadi maalik ko dena hai (₹)", "गाड़ी मालिक को देना है (₹)"), true)}
      {deal === "hire" && isNew ? input("hireNow", t("Given to him now (₹)", "Use abhi diya (₹)", "उसे अभी दिया (₹)"), true, t("Leave empty if nothing yet", "Abhi nahi diya to khaali", "अभी नहीं दिया तो ख़ाली")) : null}
      {deal === "hire" && isNew && p(f.hireNow) > 0 ? <label className={label}>{t("From which account", "Kis account se diya", "किस खाते से दिया")}<select value={f.hireFrom ?? ""} onChange={(e) => set({ hireFrom: e.target.value })} className={field}><option value="">{word(w.lang, "chooseAccount")}</option>{w.accounts.filter((a) => !a.driverId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label> : null}
      {deal === "hire" && p(f.freight) > 0 && p(f.hireAmount) > 0 ? <p className="col-span-2 flex justify-between gap-3 text-sm"><span>{left < 0 ? word(w.lang, "loss") : t("Left with me", "Mera bachega", "मेरा बचेगा")}</span><b className={`tabular-nums ${left < 0 ? "text-red-400" : "text-emerald-400"}`}>{formatRupees(Math.abs(left))}</b></p> : null}
      {deal === "hire" ? <p className="col-span-2 text-xs text-muted">{t("Bought the material yourself? Add it on the trip afterwards with \"Add expense\".", "Maal bhi aapne kharida? To baad mein trip par \"Kharcha likho\" se jodo.", "माल भी आपने ख़रीदा? तो बाद में ट्रिप पर \"ख़र्च लिखें\" से जोड़ें।")}</p> : null}
    </div>
  );
}

/** On a trip run with a hired truck: what its owner is to get, each thing given to him, and a way to give more. */
export function HirePanel({ trip, raw }: { trip: TripRow; raw: unknown }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"pay" | { undo: string }>(); const r = (raw && typeof raw === "object" ? raw : {}) as { hire?: Hire; deal?: unknown; fullFreight?: unknown };
  if (!r.hire) return null;
  const h = hireState(r.hire); const name = h.owner || t("Truck owner", "Gaadi maalik", "गाड़ी मालिक"); const line = "flex justify-between gap-3 border-t border-hairline py-2.5 text-sm first:border-0";
  if (r.deal === "commission") { const full = rupeesToPaise(String(r.fullFreight ?? "")) ?? 0; return <Panel title={t("On commission", "Commission par", "कमीशन पर")}><dl><div className={line}><dt className="text-muted">{t("Truck owner", "Gaadi maalik", "गाड़ी मालिक")}</dt><dd>{name}</dd></div>{full > 0 ? <div className={line}><dt className="text-muted">{t("Whole freight (his)", "Poora bhaada (uska)", "पूरा भाड़ा (उसका)")}</dt><dd className="tabular-nums">{formatRupees(full)}</dd></div> : null}<div className={line}><dt className="text-muted">{t("My commission", "Mera commission", "मेरा कमीशन")}</dt><dd className="tabular-nums">{formatRupees(rupeesToPaise(trip.freight) ?? 0)}</dd></div></dl></Panel>; }
  const given = w.entries.filter((e) => tagsOf(e.tags).includes(`${HIRE_TAG}${trip.id}`)); const keep = (add: number) => w.change("trips.json", (f) => withRecord(f, "trips", trip.id, (x) => ({ ...x, hire: hireAfter((x.hire ?? {}) as Hire, add) })));
  return (
    <Panel title={`${t("Truck owner", "Gaadi maalik", "गाड़ी मालिक")}: ${name}`} action={h.leftPaise > 0 ? <button type="button" onClick={() => show("pay")} className={primary}>{t("Give money", "Paisa do", "पैसा दें")}</button> : null}>
      <dl><div className={line}><dt className="text-muted">{t("Hire agreed", "Tay kiraya", "तय किराया")}</dt><dd className="tabular-nums">{formatRupees(h.amountPaise)}</dd></div><div className={line}><dt className="text-muted">{t("Given", "De diya", "दे दिया")}</dt><dd className="tabular-nums">{formatRupees(h.paidPaise)}</dd></div>
        <div className={`${line} font-medium`}><dt>{t("Still to give", "Dena baaki", "देना बाकी")}</dt><dd className={`tabular-nums ${h.leftPaise > 0 ? "text-warning" : "text-emerald-400"}`}>{formatRupees(h.leftPaise)}</dd></div></dl>
      {given.length > 0 ? <ul className="mt-2 border-t border-hairline">{given.map((e) => <li key={e.id} className="flex min-h-11 items-center gap-3 border-t border-hairline py-1.5 text-sm first:border-0"><span className="min-w-0 flex-1 text-muted">{dayWord(w.lang, dayOf(e.occurredAt))}{(e.note ?? "").includes(" · ") ? ` · ${(e.note ?? "").split(" · ").slice(1).join(" · ")}` : ""}</span><span className="tabular-nums">{formatRupees(Number(e.amount) || 0)}</span><button type="button" onClick={() => show({ undo: e.id })} aria-label={`${t("Remove", "Hatao", "हटाएँ")}: ${formatRupees(Number(e.amount) || 0)}`} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-white/5"><X aria-hidden="true" className="size-4" /></button></li>)}</ul> : null}
      {sheet === "pay" ? <Sheet title={`${name}: ${rs(h.leftPaise)}`} onClose={close}><ActionForm onDone={close} start={{ amount: String(h.leftPaise / 100), what: "money", date: w.today }} fields={[
        { k: "what", label: t("What did you give?", "Kya diya?", "क्या दिया?"), type: "select", options: [["money", t("Money", "Paisa", "पैसा")], ["diesel", t("Diesel", "Diesel", "डीज़ल")], ["other", t("Something else", "Aur kuch", "और कुछ")]] }, { k: "amount", label: t("Worth (₹)", "Kitne ka (₹)", "कितने का (₹)"), type: "money" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today },
        { k: "account", label: t("From which account", "Kis account se diya", "किस खाते से दिया"), type: "account" }, { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true }]}
        below={(v) => { const p = rupeesToPaise(v.amount ?? "") ?? 0; return p > 0 && p < h.leftPaise ? <span>{t("Then left", "Phir baaki", "फिर बाकी")}: {rs(h.leftPaise - p)}</span> : null; }}
        onSave={async (v) => {
          const p = rupeesToPaise(v.amount ?? "") ?? 0; if (p <= 0) return word(w.lang, "pAmount"); if (p > h.leftPaise) return t(`Only ${rs(h.leftPaise)} is left to give.`, `Sirf ${rs(h.leftPaise)} dena baaki hai.`, `सिर्फ़ ${rs(h.leftPaise)} देना बाकी है।`);
          const what = [v.what === "diesel" ? t("Diesel", "Diesel", "डीज़ल") : "", v.note ?? ""].map((x) => x.trim()).filter(Boolean).join(" · ");
          if (!(await w.add(hirePlan(trip, h.owner, p, v.account ?? "", what), v.date ?? w.today))) return word(w.lang, "failed");
          return (await keep(p)) ? null : word(w.lang, "failed");
        }} /></Sheet> : null}
      {sheet && typeof sheet === "object" ? <Sheet title={name} onClose={close}><Confirm text={t("This payment is taken away and the amount is to be given again.", "Ye payment hat jayega aur utna paisa phir se dena baaki dikhega.", "यह भुगतान हट जाएगा और उतना पैसा फिर से देना बाकी दिखेगा।")} label={t("Remove", "Hatao", "हटाएँ")} onDone={close} onYes={async () => {
        const e = given.find((x) => x.id === sheet.undo); if (!e) return null;
        if (!(await w.push([removeItem(e, new Date().toISOString())]))) return word(w.lang, "failed");
        return (await keep(-Math.round(Number(e.amount) || 0))) ? null : word(w.lang, "failed");
      }} /></Sheet> : null}
    </Panel>
  );
}

/** Every truck owner who is still to be given hire, and for which trips. */
export function OwnersDue() {
  const w = useWork(); const t = useSay(); const file = w.file("trips.json") as { trips?: Array<{ id: string; number: string; hire?: Hire }> } | null; const list = ownersDue((Array.isArray(file?.trips) ? file.trips : []).filter((x) => x && typeof x === "object"));
  if (list.length === 0) return null;
  return <Panel title={t("To give to truck owners", "Gaadi maalikon ko dena hai", "गाड़ी मालिकों को देना है")}><ul>{list.map((o) => <li key={o.owner} className="flex items-center gap-3 border-t border-hairline py-2.5 text-sm first:border-0"><span className="min-w-0 flex-1"><span className="block">{o.owner || t("Name not written", "Naam nahi likha", "नाम नहीं लिखा")}</span><span className="flex flex-wrap gap-x-3 text-xs">{o.trips.map((x) => <Open key={x.id} kind="trip" id={x.id}>{x.number}: {formatRupees(x.paise)}</Open>)}</span></span><b className="font-medium tabular-nums text-warning">{formatRupees(o.paise)}</b></li>)}</ul></Panel>;
}

/** On a load of a bill whose truck is not one of the owner's: its hire can be written with it. */
export function LoadHire({ line, mine, onChange }: { line: BillLineInput; mine: ReadonlyArray<{ number?: string }>; onChange: (h: BillLineInput["hire"]) => void }) {
  const t = useSay(); const flat = (v?: string) => (v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (line.tripId || flat(line.vehicle).length < 4 || mine.some((v) => flat(v.number) === flat(line.vehicle))) return null;
  if (!line.hire) return <button type="button" onClick={() => onChange({ owner: "", amount: "" })} className={`${small} mt-3`}><Plus aria-hidden="true" className="size-3.5" />{t("Somebody else's truck? Write his hire", "Dusre ki gaadi hai? Uska kiraya likho", "दूसरे की गाड़ी है? उसका किराया लिखें")}</button>;
  const h = line.hire; const left = amountOf(line) - (rupeesToPaise(h.amount) ?? 0);
  return <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-white/[0.04] p-3"><label className={label}>{t("Truck owner or broker", "Gaadi maalik ya broker", "गाड़ी मालिक या ब्रोकर")}<input value={h.owner} onChange={(e) => onChange({ ...h, owner: e.target.value })} maxLength={60} className={field} /></label><label className={label}>{t("Hire for the truck owner (₹)", "Gaadi maalik ko dena hai (₹)", "गाड़ी मालिक को देना है (₹)")}<input value={h.amount} onChange={(e) => onChange({ ...h, amount: e.target.value })} inputMode="decimal" className={field} /></label>
    <p className="col-span-2 flex items-center justify-between gap-3 text-xs text-muted"><span>{t("A trip is made for it, and his money is shown in Trips. It is not printed on the bill.", "Iski trip ban jayegi aur uska paisa Trips mein dikhega. Bill par ye nahi chhapega.", "इसकी ट्रिप बन जाएगी और उसका पैसा ट्रिप में दिखेगा। बिल पर यह नहीं छपेगा।")}{rupeesToPaise(h.amount) ? ` ${t("Left with me", "Mera bachega", "मेरा बचेगा")}: ${rs(left)}` : ""}</span><button type="button" onClick={() => onChange(undefined)} className="min-h-10 shrink-0">{t("Remove", "Hatao", "हटाएँ")}</button></p></div>;
}

/** Money, diesel or a tyre taken with a bill, inside the bill's own form. */
export function GaveInline({ v, onChange }: { v: Values; onChange: (v: Values) => void }) {
  const w = useWork(); const t = useSay(); const set = (k: string, x: string) => onChange({ ...v, [k]: x }); const given = (v.amount ?? "").trim() !== "";
  return <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
    <label className={label}>{t("Payment or advance they gave (₹, optional)", "Unhone paisa ya advance diya (₹, zaroori nahi)", "उन्होंने पैसा या एडवांस दिया (₹, ज़रूरी नहीं)")}<input value={v.amount ?? ""} onChange={(e) => set("amount", e.target.value)} inputMode="decimal" className={field} /></label>
    {given ? <label className={`${label} content-end`}>{t("What did they give?", "Kya diya?", "क्या दिया?")}<select value={v.what || "money"} onChange={(e) => set("what", e.target.value)} className={field}>{gaveKinds(t).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label> : null}
    {given ? gaveFields(t, w).filter((f) => f.show?.({ ...v, what: v.what || "money" })).map((f) => <label key={f.k} className={`${label} content-end`}>{f.label}{f.type === "account" ? <select value={v.account ?? ""} onChange={(e) => set("account", e.target.value)} className={field}><option value="">{word(w.lang, "chooseAccount")}</option>{w.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
      : f.type === "select" ? <select value={v[f.k] ?? ""} onChange={(e) => set(f.k, e.target.value)} className={field}><option value="">-</option>{(f.options ?? []).map(([x, l]) => <option key={x} value={x}>{l}</option>)}</select>
        : <input value={v[f.k] ?? ""} onChange={(e) => set(f.k, e.target.value)} inputMode={f.type === "number" ? "decimal" : undefined} maxLength={60} className={field} />}</label>) : null}
  </div>;
}

/** A load's amount when no rate is written: a trip agreed for one sum, or a load sold for one. */
export function LoadAmount({ line, onChange }: { line: { quantity: string; rate: string; keptPaise?: number }; onChange: (paise: number) => void }) {
  const t = useSay();
  if (Number(line.quantity.replace(/,/g, "")) > 0 && Number(line.rate.replace(/,/g, "")) > 0) return null;
  return <label className={label}>{t("Amount (₹)", "Kul rakam (₹)", "कुल रकम (₹)")}<input defaultValue={line.keptPaise ? String(line.keptPaise / 100) : ""} onChange={(e) => onChange(rupeesToPaise(e.target.value) ?? 0)} inputMode="decimal" className={field} /></label>;
}
