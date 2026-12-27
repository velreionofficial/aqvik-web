"use client";

/** Trips over any time and any truck (S122): their totals, the list, and both on paper, short or in full. */
import { useState } from "react";
import { FileText, Printer } from "lucide-react";

import { periodDays, type Period } from "@/lib/app/books";
import { tripsHtml, tripTotals, type TripSheet } from "@/lib/app/core/tripBook";
import { tripCash } from "@/lib/app/driverCash";
import { formatRupees } from "@/lib/app/profiles";
import { dayWord, word, type WordKey } from "@/lib/app/words";
import { button, Figures, TripList, type TripRow } from "./details";
import { usePocket } from "./driver";
import { field } from "./entry";
import { Panel } from "./home";
import { chipOf, rs, useSay, useWork } from "./work";

const FOOT = '<div class="foot">Made with <b style="color:#0b2a5b;letter-spacing:2px">AQVIK</b> · free money &amp; business app · aqvik.com</div>';
function usePaper() {
  const w = useWork();
  return (sheets: readonly TripSheet[], about: string, detailed: boolean, driver?: { title: string; rows: Array<[string, string]> }) => w.print(tripsHtml(sheets, { lang: w.lang, business: w.business, about, detailed, footer: FOOT, button: true, ...(driver ? { driverTitle: driver.title, driverRows: driver.rows } : {}) }));
}

export function TripsBoard({ trips, vehicles, vehicleId = "" }: { trips: readonly TripRow[]; vehicles: ReadonlyArray<{ id: string; number?: string }>; /** On a truck's own page: that truck only. */ vehicleId?: string }) {
  const w = useWork(); const t = useSay(); const paper = usePaper(); const k = (x: WordKey) => word(w.lang, x);
  const [span, setSpan] = useState<Period | "all" | "pick">("month"); const [month, setMonth] = useState(w.today.slice(0, 7)); const [truck, setTruck] = useState(vehicleId); const [who, setWho] = useState("");
  const days = span === "all" ? { from: "0000", to: "9999" } : span === "pick" ? { from: `${month}-01`, to: `${month}-31` } : periodDays(span, span === "month" ? `${w.today.slice(0, 7)}-31` : w.today);
  const shown = trips.filter((x) => x.date >= days.from && x.date <= days.to && (!truck || x.vehicleId === truck) && (!who || x.customerId === who)).sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
  const byId = new Map(w.tripBook().sheets.map((s) => [s.trip.id, s])); const sheets = shown.flatMap((x) => { const s = byId.get(x.id); return s ? [s] : []; }); const sum = tripTotals(sheets);
  const customers = [...new Map(trips.filter((x) => x.customerId).map((x) => [x.customerId, x.customerName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const monthName = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString(w.lang === "hi" ? "hi-IN" : "en-IN", { month: "long", year: "numeric" });
  const time = span === "all" ? k("allTime") : span === "month" ? monthName(w.today.slice(0, 7)) : span === "pick" ? monthName(month) : span === "last" ? monthName(days.from.slice(0, 7)) : k("thisYear");
  const about = [time, truck ? vehicles.find((v) => v.id === truck)?.number ?? truck : "", customers.find(([id]) => id === who)?.[1] ?? ""].filter(Boolean).join(" · ");
  const old = [...sheets].reverse(); const chips: Array<[typeof span, string]> = [["month", k("thisMonth")], ["last", k("lastMonth")], ["pick", t("Choose month", "Mahina chuno", "महीना चुनें")], ["year", k("thisYear")], ["all", k("allTime")]];
  return (
    <Panel title={`${k("trips")} (${shown.length})`}>
      {trips.length === 0 ? <p className="py-3 text-sm text-muted">{k("noTrips")}</p> : <div className="grid gap-4">
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">{chips.map(([x, l]) => <button key={x} type="button" aria-pressed={span === x} onClick={() => setSpan(x)} className={chipOf(span === x)}>{l}</button>)}</div>
        <div className="grid grid-cols-2 gap-3 sm:max-w-2xl sm:grid-cols-3">
          {span === "pick" ? <label className="grid min-w-0 gap-1.5 text-sm text-muted">{t("Month", "Mahina", "महीना")}<input type="month" value={month} max={w.today.slice(0, 7)} onChange={(e) => { if (e.target.value) setMonth(e.target.value); }} className={field} /></label> : null}
          {vehicleId ? null : <label className="grid min-w-0 gap-1.5 text-sm text-muted">{k("vehicle")}<select value={truck} onChange={(e) => setTruck(e.target.value)} className={field}><option value="">{t("All vehicles", "Sab gaadiyan", "सब गाड़ियाँ")}</option>{vehicles.map((v) => <option key={v.id} value={v.id}>{v.number ?? v.id}</option>)}</select></label>}
          {customers.length > 0 ? <label className="grid min-w-0 gap-1.5 text-sm text-muted">{k("customer")}<select value={who} onChange={(e) => setWho(e.target.value)} className={field}><option value="">{t("All customers", "Sab customer", "सब ग्राहक")}</option>{customers.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label> : null}
        </div>
        {sheets.length > 0 ? <>
          <Figures narrow={vehicleId !== ""} list={[[k("earned"), formatRupees(sum.earnedPaise)], [k("out"), formatRupees(sum.spentPaise)], [k(sum.profitPaise < 0 ? "loss" : "profit"), formatRupees(Math.abs(sum.profitPaise)), sum.profitPaise < 0 ? "bad" : sum.profitPaise > 0 ? "good" : undefined], [t(`Per day (${sum.days} days)`, `Har din ka (${sum.days} din)`, `हर दिन का (${sum.days} दिन)`), sum.days > 0 ? rs(sum.perDayPaise) : "-"]]} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => paper(old, about, false)} className={button}><Printer aria-hidden="true" className="size-4 text-muted" />{t("Short PDF", "Chhota PDF", "छोटा PDF")}</button>
            <button type="button" onClick={() => paper(old, about, true)} className={button}><FileText aria-hidden="true" className="size-4 text-muted" />{t("Full detail PDF", "Poora detail PDF", "पूरा विवरण PDF")}</button>
            <p className="basis-full text-xs text-muted">{t("Short: one line a trip with income, expense, profit, dates and days. Full: every entry of every trip.", "Chhota: har trip ki ek line, income, kharcha, munafa, tareekh aur din. Poora: har trip ki har entry.", "छोटा: हर ट्रिप की एक लाइन, आमदनी, ख़र्च, मुनाफ़ा, तारीख और दिन। पूरा: हर ट्रिप की हर एंट्री।")}</p>
          </div>
          <TripList lang={w.lang} trips={shown.slice(0, 300)} /></> : <p className="py-3 text-sm text-muted">{t("No trip in this time.", "Is samay mein koi trip nahi.", "इस समय में कोई ट्रिप नहीं।")}</p>}
      </div>}
    </Panel>
  );
}

/** One trip's PDF: the owner's own, with the profit in it, or the one to give the customer. */
export function TripPdfChoice({ trip, onCustomer, onDone }: { trip: TripRow; onCustomer: () => void; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const paper = usePaper(); const book = w.tripBook(); const s = book.sheets.find((x) => x.trip.id === trip.id); const pocket = usePocket(trip.driverId || "-");
  const c = pocket ? tripCash(w.entries, pocket.id, trip.id, Math.round(Number(pocket.currentBalance) || 0), new Map(book.paid.filter((p) => p.tripId === trip.id).map((p) => [p.paymentId, p.paise])), trip.driverId) : null; const name = s?.trip.driver ?? "";
  const rows: Array<[string, string]> = c && c.givenPaise + c.freightPaise + c.spentPaise > 0 ? ([
    [t("Left with him from before", "Pehle ka bacha hua", "पहले का बचा हुआ"), c.beforePaise], [t("Given by me", "Maine diya", "मैंने दिया"), c.givenPaise], [t("Freight he received", "Bhaada usko mila", "भाड़ा उसको मिला"), c.freightPaise], [t("Spent on this trip", "Is trip mein kharch", "इस ट्रिप में ख़र्च"), -c.spentPaise],
    [t("Kept as his pay", "Apni tankhwah ya bhatta rakha", "अपनी तनख्वाह या भत्ता रखा"), -c.keptPaise], [t("Given back to me", "Mujhe wapas diya", "मुझे वापस दिया"), -c.returnedPaise], [t("Outside this trip", "Is trip ke alawa", "इस ट्रिप के अलावा"), c.otherPaise],
  ] as Array<[string, number]>).filter(([, p]) => p !== 0).map(([l, p]): [string, string] => [l, rs(p)]).concat([[c.nowPaise < 0 ? t(`You owe ${name}`, `${name} ko dena hai`, `${name} को देना है`) : t(`With ${name} now`, `Abhi ${name} ke paas`, `अभी ${name} के पास`), rs(Math.abs(c.nowPaise))]]) : [];
  const big = `${button} !h-auto w-full flex-col !items-start !whitespace-normal py-3 text-left`;
  return (
    <div className="grid gap-3">
      {s ? <button type="button" onClick={() => { paper([s], `${trip.number} · ${dayWord(w.lang, trip.date)}`, true, rows.length > 0 ? { title: t(`${name}'s money`, `${name} ka hisaab`, `${name} का हिसाब`), rows } : undefined); onDone(); }} className={big}><b>{t("For me: full account", "Mere liye: poora hisaab", "मेरे लिए: पूरा हिसाब")}</b><span className="text-xs text-muted">{t("Every income and expense, the profit, the days, and the driver's money.", "Saari income aur kharche, munafa, kitne din lage, aur driver ka hisaab.", "सारी आमदनी और ख़र्च, मुनाफ़ा, कितने दिन लगे, और ड्राइवर का हिसाब।")}</span></button> : null}
      <button type="button" onClick={() => { onCustomer(); onDone(); }} className={big}><b>{t("For the customer", "Customer ko dene ke liye", "ग्राहक को देने के लिए")}</b><span className="text-xs text-muted">{t("Material, weight, rate and freight only. Your expenses and profit are not on it.", "Sirf maal, wazan, rate aur bhaada. Aapka kharcha aur munafa isme nahi hota.", "सिर्फ़ माल, वज़न, रेट और भाड़ा। आपका ख़र्च और मुनाफ़ा इसमें नहीं होता।")}</span></button>
    </div>
  );
}
