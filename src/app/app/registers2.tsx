"use client";

/** Bookings, mandi pattis and a contractor's sites, written on the website as they are in the app (S111). */
import { useState } from "react";
import { Plus, Printer, X } from "lucide-react";

import { BOOKING_CATEGORY, balanceEvent, bookingFrom, bookingMoney, bookingNumber, bookingProblem, bookingTags, dayBoard, draftAmount, kindOfPack, parseBookings, paymentNote, roomTakenFor, totalsOf, withBooking, withRoom, type Booking, type BookingDraft, type BookingStatus, type GstRate } from "@/lib/app/core/booking";
import { buyerEvent, eventKey, farmerEvent, orderPattis, parsePattis, pattiFrom, pattiMath, pattiNumber, pattiTotals, PATTI_UNITS, withPatti, type Patti, type PattiDraft, type PattiLine, type PattiUnit } from "@/lib/app/core/patti";
import { parseHazri, runningBillEvent, siteMoney, siteProblem, siteTags, wageEvent, withHazri, workerLines, daysText, type HazriMark, type Site, type SiteWorker } from "@/lib/app/core/site";
import { bookHtml } from "@/lib/app/books";
import { categoryId } from "@/lib/app/categories";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { records } from "@/lib/app/safe";
import { newItem, PATTI_NAMESPACE, paiseText, recordId, removeItem, tagText, timeOf, uuid5, withRecord } from "@/lib/app/writes";
import { dayWord, word } from "@/lib/app/words";
import { button, primary } from "./details";
import { field } from "./entry";
import { Heading, Open, Panel } from "./home";
import { ActionForm, Confirm, NEW, partyId, partyName, rs, Sheet, small, Tiles, useSay, useSheet, useWork, type Field, type Say, type Work } from "./work";

const failed = (w: Work) => word(w.lang, "failed");
const rowsOf = (w: Work) => w.entries.map((e) => ({ type: e.type, amount: e.amount, accountId: e.accountId ?? null, borrowLendId: e.borrowLendId ?? null, tags: tagText(e.tags) }));

/* ================ bookings ================ */
const statusWord = (t: Say, b: Booking) => ({ booked: t("Booked", "Book", "बुक"), running: b.kind === "room" ? t("Checked in", "Ruke hain", "रुके हैं") : t("Going on", "Chalu", "चालू"), done: t("Finished", "Poori", "पूरी"), cancelled: t("Cancelled", "Cancel", "रद्द") })[b.status];

function BookingForm({ booking, onDone }: { booking: Booking | null; onDone: () => void }) {
  const w = useWork(); const t = useSay();
  const file = parseBookings(w.file("bookings.json")); const kind = booking?.kind ?? kindOfPack(w.profile.packId); const room = kind === "room";
  const draft = (v: Record<string, string>): BookingDraft => ({ kind, name: v.name ?? "", phone: v.phone ?? "", title: v.title ?? "", from: v.from ?? "", to: room ? v.to ?? "" : v.to || (v.from ?? ""), rate: v.rate ?? "", amount: v.amount ?? "", gstRate: Number(v.gst || 0) as GstRate, note: v.note ?? "" });
  const fields: Field[] = [
    { k: "name", label: t("Customer", "Customer", "ग्राहक"), wide: true }, { k: "phone", label: t("Phone", "Phone", "फ़ोन"), type: "phone", optional: true },
    room && file.rooms.length > 0 ? { k: "title", label: t("Room", "Kamra", "कमरा"), type: "select", options: file.rooms.map((r) => [r.name, r.name] as const) } : { k: "title", label: room ? t("Room", "Kamra", "कमरा") : t("What for?", "Kis cheez ki booking?", "किस चीज़ की बुकिंग?") },
    { k: "from", label: room ? t("Arrives", "Kab aayenge", "कब आएँगे") : t("From", "Kab se", "कब से"), type: "date" }, { k: "to", label: room ? t("Leaves", "Kab jayenge", "कब जाएँगे") : t("To", "Kab tak", "कब तक"), type: "date", optional: !room },
    room ? { k: "rate", label: t("Rent per night (₹)", "Ek raat ka kiraya (₹)", "एक रात का किराया (₹)"), type: "money" } : { k: "amount", label: t("Agreed amount (₹)", "Tay rakam (₹)", "तय रकम (₹)"), type: "money" },
    { k: "gst", label: "GST", type: "select", options: [["0", t("No GST", "GST nahi", "GST नहीं")], ["5", "5%"], ["18", "18%"]] }, { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true },
  ];
  const first = file.rooms[0];
  return <ActionForm fields={fields} onDone={onDone} start={booking ? { name: booking.name, phone: booking.phone, title: booking.title, from: booking.from, to: booking.to, rate: booking.ratePaise ? paiseText(booking.ratePaise) : "", amount: paiseText(booking.amountPaise), gst: String(booking.gstRate), note: booking.note } : { from: w.today, rate: room && first?.ratePaise ? paiseText(first.ratePaise) : "" }}
    below={(v) => { const a = draftAmount(draft(v)); return a === null ? null : <>{word(w.lang, "total")} <b className="text-foreground">{rs(totalsOf({ amountPaise: a, gstRate: Number(v.gst || 0) as GstRate }).totalPaise)}</b>{v.gst === "0" ? "" : ` (GST ${v.gst}%)`}</>; }}
    onSave={async (v) => {
      const d = draft(v); const problem = bookingProblem(d, file.bookings, booking?.id, w.today);
      if (problem) return { name: t("Write the name.", "Naam likho.", "नाम लिखें।"), title: t("Write what is booked.", "Kya book hai likho.", "क्या बुक है लिखें।"), dates: t("The end must come after the start.", "Aakhri din pehle din ke baad ho.", "आख़िरी दिन पहले दिन के बाद हो।"), rate: t("Write the rent.", "Kiraya likho.", "किराया लिखें।"), amount: word(w.lang, "pAmount"), roomTaken: t("This room is taken on those nights.", "Ye kamra un raaton mein bhara hai.", "यह कमरा उन रातों में भरा है।") }[problem];
      const id = booking?.id ?? recordId();
      return (await w.change("bookings.json", (f) => { const x = parseBookings(f); const old = x.bookings.find((b) => b.id === id); return { ...((f as object) ?? {}), ...withBooking(x, bookingFrom(d, id, bookingNumber(x.next), new Date().toISOString(), old)) }; })) ? null : failed(w);
    }} />;
}
export function BookingsPage({ title }: { title: string }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"add" | "room">();
  const file = parseBookings(w.file("bookings.json")); const rows = rowsOf(w); const board = dayBoard(file, w.today); const hotel = kindOfPack(w.profile.packId) === "room";
  const rank = { running: 0, booked: 1, done: 2, cancelled: 3 };
  const list = file.bookings.map((b) => ({ b, m: bookingMoney(b, rows) })).sort((x, y) => rank[x.b.status] - rank[y.b.status] || (x.b.status === "booked" ? x.b.from.localeCompare(y.b.from) : y.b.from.localeCompare(x.b.from)));
  return (
    <div className="grid gap-4 lg:gap-5">
      <Heading title={title} action={<div className="flex gap-2">{hotel ? <button type="button" onClick={() => show("room")} className={button}>{t("Add room", "Kamra jodo", "कमरा जोड़ें")}</button> : null}<button type="button" onClick={() => show("add")} className={primary}><Plus aria-hidden="true" className="size-4" />{t("New booking", "Nayi booking", "नई बुकिंग")}</button></div>} />
      <Tiles list={[[t("Still to come", "Lena baaki", "लेना बाकी"), rs(list.reduce((s, x) => s + x.m.balancePaise, 0))], [t("Starting today", "Aaj se", "आज से"), String(board.arriving.length)], [t("Going on", "Chalu", "चालू"), String(board.running.length)], hotel ? [t("Rooms free tonight", "Aaj khali kamre", "आज ख़ाली कमरे"), board.roomsFree === null ? "-" : String(board.roomsFree)] : [t("Coming up", "Aage ki", "आगे की"), String(board.upcoming.length)]]} />
      <Panel>{list.length === 0 ? <p className="py-3 text-sm text-muted">{t("No booking yet.", "Abhi koi booking nahi.", "अभी कोई बुकिंग नहीं।")}</p> : <ul>{list.map(({ b, m }) => (
        <li key={b.id} className={`flex items-center gap-3 border-t border-hairline py-2.5 text-sm first:border-0 ${b.status === "cancelled" ? "text-muted" : ""}`}><span className="min-w-0 flex-1"><Open kind="booking" id={b.id}>{b.name}</Open><span className="block text-xs text-muted">{[b.number, b.title, b.from === b.to ? dayWord(w.lang, b.from) : `${dayWord(w.lang, b.from)} - ${dayWord(w.lang, b.to)}`, statusWord(t, b)].filter(Boolean).join(" · ")}</span></span><span className="text-right tabular-nums">{rs(m.totalPaise)}<span className={`block text-xs ${m.balancePaise > 0 ? "text-warning" : "text-muted"}`}>{m.balancePaise > 0 ? `${word(w.lang, "dueAfter")} ${rs(m.balancePaise)}` : word(w.lang, "settled")}</span></span></li>
      ))}</ul>}</Panel>
      {sheet === "add" ? <Sheet title={t("New booking", "Nayi booking", "नई बुकिंग")} onClose={close}><BookingForm booking={null} onDone={close} /></Sheet> : null}
      {sheet === "room" ? <Sheet title={t("Add room", "Kamra jodo", "कमरा जोड़ें")} onClose={close}><ActionForm onDone={close} fields={[{ k: "name", label: t("Room name or number", "Kamre ka naam ya number", "कमरे का नाम या नंबर") }, { k: "rate", label: t("Rent per night (₹)", "Ek raat ka kiraya (₹)", "एक रात का किराया (₹)"), type: "money" }]}
        below={() => file.rooms.map((r) => `${r.name} (${rs(r.ratePaise)})`).join(", ")}
        onSave={async (v) => { const rate = rupeesToPaise(v.rate ?? ""); if (!rate) return t("Write the rent.", "Kiraya likho.", "किराया लिखें।"); const name = (v.name ?? "").trim();
          return (await w.change("bookings.json", (f) => { const x = parseBookings(f); const old = x.rooms.find((r) => r.name.toLowerCase() === name.toLowerCase()); return { ...((f as object) ?? {}), ...withRoom(x, { id: old?.id ?? recordId(), name, ratePaise: rate, updatedAt: new Date().toISOString() }) }; })) ? null : failed(w); }} /></Sheet> : null}
    </div>
  );
}
export function BookingActions({ booking: b }: { booking: Booking }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"pay" | "refund" | "edit" | "udhaar" | "cancel">(); const [msg, setMsg] = useState("");
  const m = bookingMoney(b, rowsOf(w));
  async function status(to: BookingStatus): Promise<string | null> {
    const all = parseBookings(w.file("bookings.json")).bookings; const live = (s: BookingStatus) => s === "booked" || s === "running";
    if (live(to) && !live(b.status) && roomTakenFor(b, all, w.today)) return t("This room is taken on those nights.", "Ye kamra un raaton mein bhara hai.", "यह कमरा उन रातों में भरा है।");
    return (await w.change("bookings.json", (f) => withRecord(f, "bookings", b.id, (r) => ({ ...r, status: to, updatedAt: new Date().toISOString() })))) ? null : failed(w);
  }
  const step = (to: BookingStatus) => void status(to).then((x) => { setMsg(x ?? ""); if (!x) w.reload(); }).catch(() => setMsg(word(w.lang, "offline")));
  const pay = (refund: boolean) => <ActionForm onDone={close} start={{ amount: refund ? "" : m.balancePaise > 0 ? paiseText(m.balancePaise) : "", date: w.today }} fields={[{ k: "amount", label: t("Amount (₹)", "Kitna (₹)", "कितना (₹)"), type: "money" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today }, { k: "account", label: word(w.lang, "account"), type: "account", wide: true }]}
    onSave={async (v) => { const amount = rupeesToPaise(v.amount ?? ""); if (!amount) return word(w.lang, "pAmount"); if (refund && amount > m.receivedPaise) return `${word(w.lang, "pTooMuch")} ${rs(m.receivedPaise)}`;
      return (await w.add(refund ? { type: "expense", amount, accountId: v.account, note: `${paymentNote(b)} refund`, tags: bookingTags(b.id) } : { type: "income", amount, accountId: v.account, categoryId: categoryId("income", BOOKING_CATEGORY), note: paymentNote(b), tags: bookingTags(b.id) }, v.date)) ? null : failed(w); }} />;
  return (
    <>
      <Tiles list={[[word(w.lang, "total"), rs(m.totalPaise)], [word(w.lang, "received"), rs(m.receivedPaise)], [word(w.lang, "onUdhaar"), rs(m.udhaarPaise)], [word(w.lang, "dueAfter"), rs(m.balancePaise)]]} />
      <div className="flex flex-wrap gap-2">
        {b.status !== "cancelled" ? <button type="button" onClick={() => show("pay")} className={primary}>{word(w.lang, "received")}</button> : null}
        {b.status === "booked" ? <button type="button" onClick={() => step("running")} className={button}>{b.kind === "room" ? t("Check in", "Check in", "चेक इन") : t("Started", "Shuru hua", "शुरू हुआ")}</button> : null}
        {b.status === "running" || (b.status === "booked" && b.kind === "event") ? <button type="button" onClick={() => step("done")} className={button}>{b.kind === "room" ? t("Check out", "Check out", "चेक आउट") : t("Finished", "Poora hua", "पूरा हुआ")}</button> : null}
        {b.status === "done" && m.balancePaise > 0 ? <button type="button" onClick={() => show("udhaar")} className={button}>{t("Put balance on udhaar", "Baaki udhaar mein daalo", "बाकी उधार में डालें")}</button> : null}
        <button type="button" onClick={() => show("edit")} className={button}>{word(w.lang, "edit")}</button>
        {m.receivedPaise > 0 ? <button type="button" onClick={() => show("refund")} className={button}>{t("Give back money", "Paisa wapas do", "पैसा वापस दें")}</button> : null}
        {b.status === "cancelled" || b.status === "done" ? <button type="button" onClick={() => step("booked")} className={button}>{t("Open again", "Phir kholo", "फिर खोलें")}</button> : <button type="button" onClick={() => show("cancel")} className={`${button} text-muted`}>{t("Cancel booking", "Booking cancel", "बुकिंग रद्द")}</button>}
      </div>
      {msg ? <p role="alert" className="text-sm text-red-400">{msg}</p> : null}
      {sheet === "pay" || sheet === "refund" ? <Sheet title={b.name} onClose={close}>{pay(sheet === "refund")}</Sheet> : null}
      {sheet === "edit" ? <Sheet title={b.number} onClose={close}><BookingForm booking={b} onDone={close} /></Sheet> : null}
      {sheet === "cancel" ? <Sheet title={b.number} onClose={close}><Confirm text={t("The booking is cancelled. Money already received stays written.", "Booking cancel hogi. Jo paisa mila wo likha rahega.", "बुकिंग रद्द होगी। जो पैसा मिला वह लिखा रहेगा।")} label={t("Cancel booking", "Booking cancel", "बुकिंग रद्द")} onYes={() => status("cancelled")} onDone={close} /></Sheet> : null}
      {sheet === "udhaar" ? <Sheet title={b.name} onClose={close}><ActionForm fields={[]} label={t("Put on udhaar", "Udhaar mein daalo", "उधार में डालें")} onDone={close} below={() => rs(m.balancePaise)} onSave={async () => {
        const id = b.partyId || (await w.addParty(b.name, b.phone, "customer")); if (!id) return failed(w);
        if (!b.partyId && !(await w.change("bookings.json", (f) => withRecord(f, "bookings", b.id, (r) => ({ ...r, partyId: id, updatedAt: new Date().toISOString() }))))) return failed(w);
        return (await w.add(balanceEvent(b, m.balancePaise, id))) ? null : failed(w);
      }} /></Sheet> : null}
    </>
  );
}

/* ================ pattis ================ */
const unitWord = (t: Say, u: PattiUnit) => ({ quintal: t("Quintal", "Quintal", "क्विंटल"), kg: "kg", nag: t("Piece", "Nag", "नग") })[u];
function PattiForm({ onDone }: { onDone: () => void }) {
  const w = useWork(); const t = useSay(); const file = parsePattis(w.file("pattis.json"));
  const blank = (): PattiLine => ({ id: recordId(), item: "", weight: "", unit: "quintal", rate: "" });
  const [lines, setLines] = useState<PattiLine[]>([blank()]);
  // One patti for this form however often Save is pressed: its record and its two entries keep the same ids.
  const [id] = useState(recordId);
  const set = (i: number, p: Partial<PattiLine>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const draft = (v: Record<string, string>, farmerId: string, buyerId: string): PattiDraft => ({ date: v.date ?? w.today, farmerId, farmerName: partyName(w, v.farmer ?? ""), buyerId, buyerName: partyName(w, v.buyer ?? ""), lines, commissionPercent: v.commission ?? "", hamali: v.hamali ?? "", tulai: v.tulai ?? "", freight: v.freight ?? "", otherLess: v.other ?? "", buyerCommissionPercent: v.buyerCommission ?? "", mandiFee: v.mandiFee ?? "", buyerOther: v.buyerOther ?? "", note: v.note ?? "" });
  const money = (k: string, l: string): Field => ({ k, label: l, type: "money", optional: true });
  const label = "grid min-w-0 gap-1 text-xs text-muted";
  return (
    <>
      <div className="mb-3 grid gap-2">{lines.map((l, i) => (
        <div key={l.id} className="grid grid-cols-2 gap-2 rounded-xl border border-hairline-strong p-3 sm:grid-cols-4">
          <label className={label}>{t("Item", "Maal", "माल")}<input value={l.item} onChange={(e) => set(i, { item: e.target.value })} maxLength={40} className={field} /></label>
          <label className={label}>{t("Weight", "Wajan", "वज़न")}<input value={l.weight} onChange={(e) => set(i, { weight: e.target.value })} inputMode="decimal" className={field} /></label>
          <label className={label}>{t("Unit", "Naap", "नाप")}<select value={l.unit} onChange={(e) => set(i, { unit: e.target.value as PattiUnit })} className={field}>{PATTI_UNITS.map((u) => <option key={u} value={u}>{unitWord(t, u)}</option>)}</select></label>
          <label className={label}>{t("Rate (₹)", "Rate (₹)", "रेट (₹)")}<input value={l.rate} onChange={(e) => set(i, { rate: e.target.value })} inputMode="decimal" className={field} /></label>
          {lines.length > 1 ? <button type="button" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="col-span-2 flex min-h-9 items-center gap-1 text-xs text-muted sm:col-span-4"><X aria-hidden="true" className="size-3.5" />{word(w.lang, "removeLoad")}</button> : null}
        </div>
      ))}<button type="button" onClick={() => setLines([...lines, { ...blank(), unit: lines[lines.length - 1]?.unit ?? "quintal" }])} className={small}>{t("+ Another item", "+ Ek aur maal", "+ एक और माल")}</button></div>
      <ActionForm onDone={onDone} start={{ date: w.today, commission: file.lastCommission, buyerCommission: file.lastBuyerCommission }} label={t("Save patti", "Patti save karo", "पट्टी सेव करें")}
        fields={[{ k: "farmer", label: t("Farmer", "Kisan", "किसान"), type: "party", kind: "supplier" }, { k: "buyer", label: t("Buyer", "Kharidar", "ख़रीदार"), type: "party", kind: "customer" }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today }, { k: "commission", label: t("Commission from farmer %", "Kisan se commission %", "किसान से कमीशन %"), type: "number", optional: true }, money("hamali", t("Hamali", "Hamali", "हम्माली")), money("tulai", t("Weighing", "Tulai", "तुलाई")), money("freight", t("Freight", "Bhaada", "भाड़ा")), money("other", t("Other cut", "Aur kaat", "और कटौती")), { k: "buyerCommission", label: t("Commission from buyer %", "Kharidar se commission %", "ख़रीदार से कमीशन %"), type: "number", optional: true }, money("mandiFee", t("Mandi fee", "Mandi fees", "मंडी शुल्क")), money("buyerOther", t("Other, buyer pays", "Aur, kharidar dega", "और, ख़रीदार देगा")), { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true }]}
        below={(v) => { const m = pattiMath(draft(v, "f", "b")); return "problem" in m ? null : <span className="grid gap-0.5 tabular-nums"><span>{t("Farmer gets", "Kisan ko", "किसान को")} <b className="text-foreground">{rs(m.farmerNetPaise)}</b></span><span>{t("Buyer pays", "Kharidar dega", "ख़रीदार देगा")} <b className="text-foreground">{rs(m.buyerTotalPaise)}</b></span></span>; }}
        onSave={async (v) => {
          const test = pattiMath(draft(v, (v.farmer ?? "") && `f${v.farmer}`, (v.buyer ?? "") && `b${v.buyer}`));
          if ("problem" in test) return { farmer: t("Choose the farmer.", "Kisan chuno.", "किसान चुनें।"), buyer: t("Choose the buyer.", "Kharidar chuno.", "ख़रीदार चुनें।"), same: t("Farmer and buyer must be different.", "Kisan aur kharidar alag hon.", "किसान और ख़रीदार अलग हों।"), lines: t("Write the item.", "Maal likho.", "माल लिखें।"), item: t("Write the item.", "Maal likho.", "माल लिखें।"), weight: t("Write the weight.", "Wajan likho.", "वज़न लिखें।"), rate: t("Write the rate.", "Rate likho.", "रेट लिखें।"), commission: t("Commission is between 0 and 100.", "Commission 0 se 100 ke beech.", "कमीशन 0 से 100 के बीच।"), charges: t("Write the charges as numbers.", "Kharche number mein likho.", "ख़र्चे संख्या में लिखें।"), tooMuchCut: t("The cuts are more than the sale.", "Kaat bikri se zyada hai.", "कटौती बिक्री से ज़्यादा है।") }[test.problem];
          const farmer = await partyId(w, v.farmer ?? "", "supplier"); const buyer = await partyId(w, v.buyer ?? "", "customer");
          if (!farmer || !buyer) return failed(w);
          const d = draft(v, farmer, buyer); const m = pattiMath(d);
          if ("problem" in m) return t("Farmer and buyer must be different.", "Kisan aur kharidar alag hon.", "किसान और ख़रीदार अलग हों।");
          const now = new Date().toISOString(); let made: Patti | null = null;
          if (!(await w.change("pattis.json", (f) => { const x = parsePattis(f); made = x.pattis.find((p) => p.id === id) ?? pattiFrom(d, m, id, pattiNumber(x.next), now); return { ...((f as object) ?? {}), ...withPatti(x, made) }; }))) return failed(w);
          const patti = made as Patti | null; if (!patti) return failed(w);
          const at = timeOf(patti.date, w.today, now); const items = [];
          for (const [side, e] of [["buyer", buyerEvent(patti)], ["farmer", farmerEvent(patti)]] as const) if (e) items.push(newItem({ id: await uuid5(eventKey(id, side), PATTI_NAMESPACE), ...e }, { profile: w.profile, id: "", at, now }));
          return (await w.push(items)) ? null : t("The patti is saved, but its udhaar was not written. Press Save again.", "Patti save hui, par udhaar nahi likha. Phir se Save dabao.", "पट्टी सेव हुई, पर उधार नहीं लिखा। फिर से सेव दबाएँ।");
        }} />
    </>
  );
}
export function PattisPage({ title }: { title: string }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"add" | { cancel: Patti }>();
  const pattis = orderPattis(parsePattis(w.file("pattis.json")).pattis); const month = pattiTotals(pattis, w.today.slice(0, 7)); const day = pattiTotals(pattis, w.today);
  const print = (p: Patti, side: "farmer" | "buyer") => {
    const m = pattiMath(p); if ("problem" in m) return;
    const row = (l: string, v: number, sign: string) => (v > 0 ? [{ cells: [l, "", "", `${sign}${formatRupees(v)}`] }] : []);
    const x = (s: string) => rupeesToPaise(s) ?? 0;
    w.print(bookHtml({ title: `${t("Patti", "Patti", "पट्टी")} ${p.number}`, business: w.businessName, period: `${dayWord(w.lang, p.date)} · ${side === "farmer" ? p.farmerName : p.buyerName}`, print: word(w.lang, "print"), right: [1, 2, 3],
      head: [t("Item", "Maal", "माल"), t("Weight", "Wajan", "वज़न"), t("Rate", "Rate", "रेट"), t("Amount", "Rakam", "रकम")],
      rows: [...p.lines.map((l, i) => ({ cells: [l.item, `${l.weight} ${unitWord(t, l.unit)}`, l.rate, formatRupees(m.lines[i]?.amountPaise ?? 0)] })),
        ...(side === "farmer" ? [...row(`${t("Commission", "Commission", "कमीशन")} ${p.commissionPercent}%`, m.commissionPaise, "-"), ...row(t("Hamali", "Hamali", "हम्माली"), x(p.hamali), "-"), ...row(t("Weighing", "Tulai", "तुलाई"), x(p.tulai), "-"), ...row(t("Freight", "Bhaada", "भाड़ा"), x(p.freight), "-"), ...row(t("Other", "Aur", "और"), x(p.otherLess), "-"), { cells: [t("Farmer gets", "Kisan ko", "किसान को"), "", "", formatRupees(m.farmerNetPaise)], bold: true }]
          : [...row(`${t("Commission", "Commission", "कमीशन")} ${p.buyerCommissionPercent}%`, m.buyerCommissionPaise, "+"), ...row(t("Mandi fee", "Mandi fees", "मंडी शुल्क"), x(p.mandiFee), "+"), ...row(t("Other", "Aur", "और"), x(p.buyerOther), "+"), { cells: [t("Buyer pays", "Kharidar dega", "ख़रीदार देगा"), "", "", formatRupees(m.buyerTotalPaise)], bold: true }])] }));
  };
  async function cancel(p: Patti): Promise<string | null> {
    const ids = [await uuid5(eventKey(p.id, "buyer"), PATTI_NAMESPACE), await uuid5(eventKey(p.id, "farmer"), PATTI_NAMESPACE)];
    const mine = w.entries.filter((e) => ids.includes(e.id));
    if (mine.length < [buyerEvent(p), farmerEvent(p)].filter(Boolean).length) return t("Cancel this patti in the app.", "Ye patti app se cancel karo.", "यह पट्टी ऐप से रद्द करें।");
    const now = new Date().toISOString();
    if (!(await w.push(mine.map((e) => removeItem(e, now))))) return failed(w);
    return (await w.change("pattis.json", (f) => withRecord(f, "pattis", p.id, (r) => ({ ...r, status: "cancelled", updatedAt: now })))) ? null : failed(w);
  }
  return (
    <div className="grid gap-4 lg:gap-5">
      <Heading title={title} action={<button type="button" onClick={() => show("add")} className={primary}><Plus aria-hidden="true" className="size-4" />{t("New patti", "Nayi patti", "नई पट्टी")}</button>} />
      <Tiles list={[[t("Earned this month", "Is mahine kamaya", "इस महीने कमाया"), rs(month.earningPaise)], [t("Sold this month", "Is mahine bika", "इस महीने बिका"), rs(month.grossPaise)], [t("Pattis today", "Aaj ki patti", "आज की पट्टी"), String(day.count)], [t("Sold today", "Aaj bika", "आज बिका"), rs(day.grossPaise)]]} />
      <Panel>{pattis.length === 0 ? <p className="py-3 text-sm text-muted">{t("No patti yet.", "Abhi koi patti nahi.", "अभी कोई पट्टी नहीं।")}</p> : <ul>{pattis.slice(0, 200).map((p) => (
        <li key={p.id} className={`flex flex-wrap items-center gap-2 border-t border-hairline py-2.5 text-sm first:border-0 ${p.status === "cancelled" ? "text-muted line-through" : ""}`}><span className="min-w-0 flex-1 basis-48"><Open kind="person" id={p.farmerId}>{p.farmerName}</Open> → <Open kind="person" id={p.buyerId}>{p.buyerName}</Open><span className="block text-xs text-muted">{[p.number, dayWord(w.lang, p.date), p.lines.map((l) => `${l.item} ${l.weight} ${unitWord(t, l.unit)}`).join(", ")].join(" · ")}</span></span>
          <span className="text-right tabular-nums">{rs(p.grossPaise)}<span className="block text-xs text-muted">{t("earned", "kamaya", "कमाया")} {rs(p.buyerTotalPaise - p.farmerNetPaise)}</span></span>
          {p.status === "posted" ? <span className="flex gap-2"><button type="button" onClick={() => print(p, "farmer")} className={small}><Printer aria-hidden="true" className="size-3.5" />{t("Farmer", "Kisan", "किसान")}</button><button type="button" onClick={() => print(p, "buyer")} className={small}><Printer aria-hidden="true" className="size-3.5" />{t("Buyer", "Kharidar", "ख़रीदार")}</button><button type="button" onClick={() => show({ cancel: p })} className={`${small} text-muted`}>{t("Cancel", "Cancel", "रद्द")}</button></span> : null}</li>
      ))}</ul>}</Panel>
      {sheet === "add" ? <Sheet title={t("New patti", "Nayi patti", "नई पट्टी")} onClose={close} wide><PattiForm onDone={close} /></Sheet> : null}
      {sheet && typeof sheet === "object" ? <Sheet title={sheet.cancel.number} onClose={close}><Confirm text={t("The buyer's and farmer's udhaar for this patti is taken off.", "Is patti ka kharidar aur kisan ka udhaar hat jayega.", "इस पट्टी का ख़रीदार और किसान का उधार हट जाएगा।")} label={t("Cancel patti", "Patti cancel", "पट्टी रद्द")} onYes={() => cancel(sheet.cancel)} onDone={close} /></Sheet> : null}
    </div>
  );
}

/* ================ sites ================ */
export const parseSites = (raw: unknown): Site[] => records((raw as { sites?: unknown } | null)?.sites).filter((s) => typeof s.id === "string" && typeof s.name === "string").map((s) => ({
  id: String(s.id), name: String(s.name), clientId: String(s.clientId ?? ""), clientName: String(s.clientName ?? ""), contract: String(s.contract ?? ""), startDate: String(s.startDate ?? ""), status: s.status === "done" ? "done" : "running",
  workers: records(s.workers).filter((x) => typeof x.staffId === "string").map((x) => ({ staffId: String(x.staffId), name: String(x.name ?? ""), wagePaise: Math.round(Number(x.wagePaise) || 0) })),
}));
function SiteForm({ site, onDone }: { site: Site | null; onDone: () => void }) {
  const w = useWork(); const t = useSay();
  return <ActionForm onDone={onDone} start={site ? { name: site.name, client: site.clientId, contract: site.contract, start: site.startDate } : { start: w.today }}
    fields={[{ k: "name", label: t("Site name", "Site ka naam", "साइट का नाम"), wide: true }, { k: "client", label: t("Client", "Client", "क्लाइंट"), type: "party", kind: "customer", optional: true }, { k: "contract", label: t("Contract (₹)", "Theka (₹)", "ठेका (₹)"), type: "money", optional: true }, { k: "start", label: t("Started", "Kab shuru", "कब शुरू"), type: "date" }]}
    onSave={async (v) => {
      const d = { name: v.name ?? "", clientId: "", clientName: partyName(w, v.client ?? ""), contract: (v.contract ?? "").trim(), startDate: v.start ?? w.today };
      const problem = siteProblem(d); if (problem) return problem === "name" ? t("Write the site name.", "Site ka naam likho.", "साइट का नाम लिखें।") : t("Write the contract as a number.", "Theka number mein likho.", "ठेका संख्या में लिखें।");
      const client = await partyId(w, v.client ?? "", "customer"); if (client === null) return failed(w);
      const id = site?.id ?? recordId(); const row = { ...d, name: d.name.trim(), clientId: client };
      return (await w.change("sites.json", (f) => { const all = records((f as { sites?: unknown } | null)?.sites); return { ...((f as object) ?? {}), sites: all.some((s) => s.id === id) ? all.map((s) => (s.id === id ? { ...s, ...row } : s)) : [...all, { id, ...row, status: "running", workers: [] }] }; })) ? null : failed(w);
    }} />;
}
export function SitesPage({ title }: { title: string }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"add">();
  const rows = rowsOf(w); const hazri = parseHazri(w.file("site-hazri.json"));
  const sites = parseSites(w.file("sites.json")).map((s) => ({ s, m: siteMoney(s, rows, hazri) })).sort((a, b) => Number(a.s.status === "done") - Number(b.s.status === "done") || b.s.startDate.localeCompare(a.s.startDate));
  return (
    <div className="grid gap-4 lg:gap-5">
      <Heading title={title} action={<button type="button" onClick={() => show("add")} className={primary}><Plus aria-hidden="true" className="size-4" />{t("New site", "Nayi site", "नई साइट")}</button>} />
      <Panel>{sites.length === 0 ? <p className="py-3 text-sm text-muted">{t("No site yet.", "Abhi koi site nahi.", "अभी कोई साइट नहीं।")}</p> : <ul>{sites.map(({ s, m }) => (
        <li key={s.id} className="flex items-center gap-3 border-t border-hairline py-2.5 text-sm first:border-0"><span className="min-w-0 flex-1"><Open kind="site" id={s.id}>{s.name}</Open><span className="block text-xs text-muted">{[s.clientName, s.status === "done" ? word(w.lang, "closed") : "", s.workers.length > 0 && s.status !== "done" && Object.keys(hazri[s.id]?.[w.today] ?? {}).length === 0 ? t("attendance not marked today", "aaj ki haazri baaki", "आज की हाज़िरी बाकी") : "", m.labourDuePaise > 0 ? `${t("wages due", "mazdoori baaki", "मज़दूरी बाकी")} ${rs(m.labourDuePaise)}` : ""].filter(Boolean).join(" · ")}</span></span><span className="text-right tabular-nums"><span className="block text-xs text-muted">{word(w.lang, m.profitPaise < 0 ? "loss" : "profit")}</span>{rs(Math.abs(m.profitPaise))}</span></li>
      ))}</ul>}</Panel>
      {sheet ? <Sheet title={t("New site", "Nayi site", "नई साइट")} onClose={close}><SiteForm site={null} onDone={close} /></Sheet> : null}
    </div>
  );
}
export function SiteActions({ site }: { site: Site }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"cost" | "bill" | "money" | "edit" | "worker" | { pay: SiteWorker; due: number }>(); const [date, setDate] = useState(w.today); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const rows = rowsOf(w); const hazri = parseHazri(w.file("site-hazri.json")); const m = siteMoney(site, rows, hazri); const lines = workerLines(site, hazri, rows); const day = hazri[site.id]?.[date] ?? {};
  async function mark(id: string, x: HazriMark) {
    setBusy(true); setMsg("");
    try { if (await w.change("site-hazri.json", (f) => withHazri(parseHazri(f), site.id, date, id, day[id] === x ? null : x))) w.reload(); else setMsg(failed(w)); } catch { setMsg(word(w.lang, "offline")); } finally { setBusy(false); }
  }
  const amount: Field = { k: "amount", label: t("Amount (₹)", "Kitna (₹)", "कितना (₹)"), type: "money" }; const when: Field = { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today }; const account: Field = { k: "account", label: word(w.lang, "account"), type: "account", wide: true }; const note: Field = { k: "note", label: t("Note", "Note", "नोट"), optional: true, wide: true };
  const kinds = [["Construction / Material", t("Material", "Saamaan", "सामान")], ["Construction / Machine & tools hire", t("Machine hire", "Machine ka kiraya", "मशीन का किराया")], ["Construction / Sub-contractor", t("Sub-contractor", "Chhota thekedar", "छोटा ठेकेदार")], ["Construction / Site transport", t("Transport", "Bhaada", "भाड़ा")], ["Construction / Labour", t("Other labour", "Aur mazdoori", "और मज़दूरी")], ["Other Expense", t("Other", "Aur", "और")]] as const;
  const MARKS: ReadonlyArray<[HazriMark, string]> = [["P", t("Full day", "Poora din", "पूरा दिन")], ["H", t("Half", "Aadha", "आधा")], ["A", t("Absent", "Nahi aaya", "नहीं आया")]];
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => show("cost")} className={primary}>{word(w.lang, "addCost")}</button><button type="button" onClick={() => show("money")} className={button}>{word(w.lang, "received")}</button>
        {site.clientId ? <button type="button" onClick={() => show("bill")} className={button}>{t("Running bill", "Running bill", "रनिंग बिल")}</button> : null}<button type="button" onClick={() => show("edit")} className={button}>{word(w.lang, "edit")}</button>
        <button type="button" onClick={() => void w.change("sites.json", (f) => withRecord(f, "sites", site.id, (r) => ({ ...r, status: site.status === "done" ? "running" : "done" }))).then((ok) => { if (ok) w.reload(); })} className={button}>{site.status === "done" ? t("Open again", "Phir kholo", "फिर खोलें") : t("Site finished", "Site poori", "साइट पूरी")}</button></div>
      <p className="text-sm text-muted">{[`${t("Wages due", "Mazdoori baaki", "मज़दूरी बाकी")}: ${rs(m.labourDuePaise)}`, m.contractLeftPaise !== null ? `${t("Contract left to bill", "Theke mein bacha", "ठेके में बचा")}: ${rs(m.contractLeftPaise)}` : ""].filter(Boolean).join(" · ")}</p>
      <Panel title={t("Workers and attendance", "Mazdoor aur haazri", "मज़दूर और हाज़िरी")} action={<button type="button" onClick={() => show("worker")} className={small}><Plus aria-hidden="true" className="size-3.5" />{t("Add worker", "Mazdoor jodo", "मज़दूर जोड़ें")}</button>}>
        <input type="date" value={date} max={w.today} aria-label={t("Day", "Din", "दिन")} onChange={(e) => { if (e.target.value) setDate(e.target.value); }} className={`${field} !w-auto`} />
        {lines.length === 0 ? <p className="py-3 text-sm text-muted">{t("Nobody on this site yet.", "Is site par abhi koi nahi.", "इस साइट पर अभी कोई नहीं।")}</p> : <ul className="mt-2">{lines.map((l) => (
          <li key={l.worker.staffId} className="grid gap-2 border-t border-hairline py-2.5 text-sm first:border-0"><div className="flex items-center gap-2"><span className="min-w-0 flex-1"><Open kind="person" id={l.worker.staffId}>{l.worker.name}</Open><span className="block text-xs text-muted">{rs(l.worker.wagePaise)} · {daysText(l.halves)} {t("days", "din", "दिन")} · {t("due", "baaki", "बाकी")} {rs(l.duePaise)}</span></span>{l.duePaise > 0 ? <button type="button" onClick={() => show({ pay: l.worker, due: l.duePaise })} className={small}>{t("Pay wage", "Mazdoori do", "मज़दूरी दें")}</button> : null}</div>
            <div className="flex gap-2">{MARKS.map(([k, x]) => <button key={k} type="button" disabled={busy} aria-pressed={day[l.worker.staffId] === k} onClick={() => void mark(l.worker.staffId, k)} className={`${small} flex-1 ${day[l.worker.staffId] === k ? "!border-primary bg-primary/10" : "text-muted"}`}>{x}</button>)}</div></li>
        ))}</ul>}
        {msg ? <p role="alert" className="mt-2 text-sm text-red-400">{msg}</p> : null}
      </Panel>
      {sheet === "edit" ? <Sheet title={site.name} onClose={close}><SiteForm site={site} onDone={close} /></Sheet> : null}
      {sheet === "cost" ? <Sheet title={`${word(w.lang, "addCost")}: ${site.name}`} onClose={close}><ActionForm onDone={close} start={{ date: w.today }} fields={[{ k: "kind", label: word(w.lang, "forWhat"), type: "select", wide: true, options: kinds }, amount, when, account, note]} onSave={async (v) => { const a = rupeesToPaise(v.amount ?? ""); if (!a) return word(w.lang, "pAmount"); return (await w.add({ type: "expense", amount: a, accountId: v.account, categoryId: categoryId("expense", v.kind ?? ""), note: v.note || site.name, tags: siteTags({ id: site.id, clientId: "" }) }, v.date)) ? null : failed(w); }} /></Sheet> : null}
      {sheet === "money" ? <Sheet title={`${word(w.lang, "received")}: ${site.name}`} onClose={close}><ActionForm onDone={close} start={{ date: w.today }} fields={[amount, when, account, note]} onSave={async (v) => { const a = rupeesToPaise(v.amount ?? ""); if (!a) return word(w.lang, "pAmount"); return (await w.add({ type: "income", amount: a, accountId: v.account, categoryId: categoryId("income", "Construction / Advance from client"), note: v.note || site.name, tags: siteTags(site) }, v.date)) ? null : failed(w); }} /></Sheet> : null}
      {sheet === "bill" ? <Sheet title={`${t("Running bill", "Running bill", "रनिंग बिल")}: ${site.clientName}`} onClose={close}><ActionForm onDone={close} start={{ date: w.today }} fields={[amount, when, note]} below={() => t("Goes on the client's udhaar. No cash moves.", "Client ke udhaar mein jayega. Cash nahi badlega.", "क्लाइंट के उधार में जाएगा। नकद नहीं बदलेगा।")} onSave={async (v) => { const a = rupeesToPaise(v.amount ?? ""); if (!a) return word(w.lang, "pAmount"); return (await w.add(runningBillEvent(site, a, v.note ?? ""), v.date)) ? null : failed(w); }} /></Sheet> : null}
      {sheet === "worker" ? <Sheet title={t("Add worker", "Mazdoor jodo", "मज़दूर जोड़ें")} onClose={close}><ActionForm onDone={close} fields={[{ k: "who", label: t("From staff", "Staff mein se", "स्टाफ़ में से"), type: "select", wide: true, options: [[NEW, t("+ New name", "+ Naya naam", "+ नया नाम")], ...w.staff.filter((s) => !site.workers.some((x) => x.staffId === s.id)).map((s) => [s.id, s.name] as const)] }, { k: "name", label: t("Name", "Naam", "नाम"), show: (v) => v.who === NEW }, { k: "wage", label: t("One day's wage (₹)", "Ek din ki mazdoori (₹)", "एक दिन की मज़दूरी (₹)"), type: "money" }]}
        onSave={async (v) => {
          const wage = rupeesToPaise(v.wage ?? ""); if (!wage) return t("Write the wage.", "Mazdoori likho.", "मज़दूरी लिखें।");
          const old = w.staff.find((s) => s.id === v.who); const name = old?.name ?? (v.name ?? "").trim(); const id = old?.id ?? (await w.addParty(name, "", "person"));
          if (!id) return failed(w);
          if (!old && !(await w.change("staff.json", (f) => { const l = (Array.isArray(f) ? f : []) as Array<Record<string, unknown>>; return [...l.filter((s) => s?.id !== id), { id, name, phone: "", role: "other", vehicleId: "", salary: "" }]; }))) return failed(w);
          return (await w.change("sites.json", (f) => withRecord(f, "sites", site.id, (r) => ({ ...r, workers: [...records(r.workers).filter((x) => x.staffId !== id), { staffId: id, name, wagePaise: wage }] })))) ? null : failed(w);
        }} /></Sheet> : null}
      {sheet && typeof sheet === "object" ? <Sheet title={`${t("Pay wage", "Mazdoori do", "मज़दूरी दें")}: ${sheet.pay.name}`} onClose={close}><ActionForm onDone={close} start={{ amount: paiseText(sheet.due), date: w.today }} fields={[amount, when, account]} onSave={async (v) => { const a = rupeesToPaise(v.amount ?? ""); if (!a) return word(w.lang, "pAmount"); return (await w.add({ ...wageEvent(site, sheet.pay, a, v.account ?? ""), categoryId: categoryId("expense", "Construction / Labour") }, v.date)) ? null : failed(w); }} /></Sheet> : null}
    </>
  );
}
