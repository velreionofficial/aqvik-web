"use client";

/**
 * Say it, or type it as you would say it (S129): a whole trip, a day's costs,
 * who paid and who was paid, in one go. On a phone the keyboard's own mic
 * writes the words; on a computer they are typed. The page shows what it
 * understood, a line each, asks "which one?" wherever two people or two
 * vehicles fit, and writes nothing until it is pressed.
 *
 * The reading is the app's (lib/app/core/fleetSpeak): rules that run here in
 * the browser. No model, and what is typed is sent nowhere to be understood.
 */
import { Mic } from "lucide-react";
import { useMemo, useState } from "react";

import { buildTrip, tripProblem, type TripInput } from "@/lib/app/business";
import { categoriesFor, categoryLabel } from "@/lib/app/categories";
import { dayIn } from "@/lib/app/core/dayIn";
import { isFleetLine, mustChoose, understandFleet, type AnyLine, type Fleet, type FleetLine, type FreightMode, type StaffSaid } from "@/lib/app/core/fleetSpeak";
import { isAction, speakOptionsFor, type Party, type SpeakAction, type SpeakQuestion } from "@/lib/app/core/speak";
import type { StaffAction } from "@/lib/app/core/staff";
import { formatRupees, isBusiness } from "@/lib/app/profiles";
import { accountFor, fleetPlans, plainPlan, staffPlans, tripInputOf, type LineTrip } from "@/lib/app/speakPlans";
import { spokenRupees, type Spoken } from "@/lib/app/spoken";
import { newItem, recordId, timeOf, type Planned } from "@/lib/app/writes";
import { dayWord, word } from "@/lib/app/words";
import { button, primary } from "./details";
import { field } from "./entry";
import { ListenButton } from "./listen";
import { chipOf, Sheet, useSay, useWork, type Work } from "./work";

type Ids = { trip: string; at: string; entries: string[] };
type Item = AnyLine & { key: string; day: string; done?: boolean; /** The key of the new trip said just before it. */ parent?: string; made?: LineTrip; category?: string; ids: Ids };
type TripRow = { id: string; number: string; vehicleId: string; customerId: string; driverId: string; from: string; to: string; open: boolean };
const NOTE: Record<StaffAction, string> = { salary: "Salary", bhatta: "Daily allowance", advance: "Advance", bills: "Bills for advance", returned: "Advance returned" };
const freshIds = (): Ids => ({ trip: recordId(), at: new Date().toISOString(), entries: Array.from({ length: 6 }, () => crypto.randomUUID()) });
const text = (v: unknown) => (typeof v === "string" ? v : "");

/** The trips on the books, as the reader needs them. */
function tripsOf(w: Work): TripRow[] {
  const file = w.file("trips.json") as { trips?: unknown } | null;
  return (Array.isArray(file?.trips) ? file.trips : []).filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object")
    .map((x) => ({ id: text(x.id), number: text(x.number), vehicleId: text(x.vehicleId), customerId: text(x.customerId), driverId: text(x.driverId), from: text(x.from), to: text(x.to), open: x.status !== "closed" })).filter((x) => x.id !== "");
}

export function SpeakPanel() {
  const w = useWork(); const t = useSay();
  const packId = w.profile.packId ?? ""; const options = useMemo(() => speakOptionsFor(packId), [packId]);
  const [said, setSaid] = useState(""); const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ text: string; good: boolean } | null>(null);
  const trips = useMemo(() => tripsOf(w), [w]);
  const customers = useMemo(() => w.people.filter((p) => p.partyType !== "supplier" && !w.staffIds.has(p.id)), [w]);
  const suppliers = useMemo(() => w.people.filter((p) => p.partyType === "supplier"), [w]);
  const numberOf = (id: string) => w.vehicles.find((v) => v.id === id)?.number ?? id;
  const staffName = (id: string) => w.staff.find((s) => s.id === id)?.name ?? "";
  const role = (r: string) => (r === "driver" ? t("driver", "driver", "ड्राइवर") : r === "khalasi" ? t("helper", "khalasi", "ख़लासी") : t("staff", "staff", "स्टाफ़"));
  const fleetOf = (canTrip: boolean): Fleet => ({
    canTrip, vehicles: canTrip || packId === "transport" ? w.vehicles.map((v) => ({ id: v.id, number: v.number })) : [], trips,
    staff: w.staff.map((s) => ({ id: s.id, name: s.name, role: s.role === "driver" || s.role === "khalasi" ? s.role : "other", vehicleId: s.vehicleId })),
  });
  if (!isBusiness(w.profile)) return null;

  function understand() {
    setMsg(null);
    const lines = understandFleet(said, w.today, fleetOf(packId === "transport"), { customers, suppliers }, options, dayIn);
    const stamp = Date.now();
    setItems(lines.map((l, i): Item => {
      const tied = isFleetLine(l) && l.trip && "fresh" in l.trip ? { trip: null, parent: `${stamp}-${l.trip.fresh}` } : {};
      return { ...l, ...tied, key: `${stamp}-${i}`, ids: freshIds() } as Item;
    }));
    if (lines.length === 0) setMsg({ text: t("Nothing was understood. Write the amount and what it was for.", "Kuch samajh nahi aaya. Rakam aur kis cheez ki thi, likho.", "कुछ समझ नहीं आया। रकम और किस चीज़ की थी, लिखें।"), good: false });
  }

  const patch = (key: string, p: Record<string, unknown>) => setItems((all) => all.map((x) => (x.key === key ? ({ ...x, ...p } as Item) : x)));
  /** A vehicle chosen on one line is the vehicle of the lines that were waiting on the same question. */
  function chooseVehicle(key: string, id: string) {
    const openOf = trips.filter((x) => x.open && x.vehicleId === id);
    setItems((all) => {
      const mine = all.find((x) => x.key === key) as (Item & FleetLine) | undefined; const at = all.findIndex((x) => x.key === key);
      return all.map((x, i): Item => {
        if (!isFleetLine(x)) return x;
        const same = i > at && !x.vehicleId && (x.vehicleChoices ?? []).join() === (mine?.vehicleChoices ?? []).join();
        if (x.key !== key && x.parent !== key && !same) return x;
        const open = x.kind === "trip" || x.parent ? [] : openOf; const usual = w.staff.filter((s) => s.role === "driver" && s.vehicleId === id);
        return { ...x, vehicleId: id, trip: open.length === 1 ? { id: open[0]?.id ?? "" } : null, tripChoices: open.length > 1 ? open.map((o) => o.id) : undefined,
          ...(x.kind === "trip" || (x.kind === "cost" && !(x.paidBy === "driver" && x.driverId)) ? { driverId: usual.length === 1 ? usual[0]?.id ?? "" : x.driverId } : {}) } as Item;
      });
    });
  }
  function chooseParty(key: string, p: Party) {
    setItems((all) => all.map((x): Item => (x.key === key ? ({ ...x, party: p, partyChoices: undefined } as Item)
      : x.parent === key && isFleetLine(x) && x.kind === "got" && x.follows ? ({ ...x, party: p } as Item) : x)));
  }
  const skip = (key: string) => setItems((all) => all.filter((x) => x.key !== key).map((x): Item => (x.parent === key ? { ...x, parent: undefined } : x)));

  async function addCustomer(key: string, name: string) {
    if (busy) return; setBusy(true); setMsg(null);
    try {
      const id = await w.addParty(name, "", "customer");
      if (!id) { setMsg({ text: word(w.lang, "failed"), good: false }); return; }
      const people = [...customers, { id, name }];
      setItems((all) => all.map((x): Item => {
        if ("kind" in x || x.problem !== "who" || (x.key !== key && x.name !== name)) return x;
        const again = understandFleet(x.text, w.today, fleetOf(packId === "transport"), { customers: people, suppliers }, options, dayIn)[0];
        return again && "kind" in again ? ({ ...again, key: x.key, day: x.day, text: x.text, ids: x.ids } as Item) : x;
      }));
      w.reload();
    } catch { setMsg({ text: word(w.lang, "offline"), good: false }); } finally { setBusy(false); }
  }

  const send = (plans: readonly Planned[], item: Item) => w.push(plans.map((p, i) => newItem(p, { profile: w.profile, id: item.ids.entries[i] ?? crypto.randomUUID(), at: timeOf(item.day, w.today, item.ids.at), now: item.ids.at })));
  const pocketOf = (staffId: string) => w.accounts.find((a) => a.driverId === staffId && staffId !== "")?.id ?? "";

  /** A new trip, written the way the trip form writes it: the record with its number, then its money. */
  async function createTrip(input: TripInput, item: Item): Promise<LineTrip | string> {
    let built: ReturnType<typeof buildTrip> | null = null;
    const ok = await w.change("trips.json", (raw) => {
      const file = (raw && typeof raw === "object" ? raw : {}) as { nextSeq?: unknown; trips?: unknown }; const list = Array.isArray(file.trips) ? (file.trips as Array<{ id?: string; number?: string } | null>) : [];
      const at = list.findIndex((x) => x?.id === item.ids.trip); const next = Math.max(1, Math.floor(Number(file.nextSeq) || 1));
      const seq = at >= 0 ? Number(/(\d+)$/.exec(list[at]?.number ?? "")?.[1]) || next : next;
      built = buildTrip(input, seq, w.profile, item.ids.trip);
      return { ...file, nextSeq: at >= 0 ? next : next + 1, trips: at >= 0 ? list.map((x, i) => (i === at ? built?.trip : x)) : [...list, built.trip] };
    });
    const made = built as ReturnType<typeof buildTrip> | null;
    if (!ok || !made) return word(w.lang, "failed");
    if (made.entries.length > 0 && !(await send(made.entries, item))) return t("The trip is saved, but its money was not. Press Save again.", "Trip save hui, par paisa nahi juda. Phir se Save dabao.", "ट्रिप सेव हुई, पर पैसा नहीं जुड़ा। फिर से सेव दबाएँ।");
    const paise = "amountPaise" in item ? item.amountPaise ?? 0 : 0;
    return { id: item.ids.trip, number: String(made.trip.number), vehicleId: input.vehicleId, customerId: input.customerId, driverId: input.driverId, duePaise: input.freightMode === "credit" ? paise : 0, leftPaise: input.freightMode === "later" ? paise : 0 };
  }

  /** One confirmed line. Gives the trip it made, null when written, or the sentence that says what is wrong. */
  async function writeOne(item: Item, trip: LineTrip | null): Promise<LineTrip | string | null> {
    if (!("kind" in item)) return null;
    const account = accountFor(w.accounts, item.way);
    const needAccount = word(w.lang, "pAccount");
    if (!isFleetLine(item)) {
      const plan = isAction(item) ? plainPlan(item as SpeakAction & { category?: string }, account, options) : null;
      if (!plan) return needAccount;
      return (await send([plan], item)) ? null : word(w.lang, "failed");
    }
    if (item.kind === "trip") {
      const input = tripInputOf(item, account); const p = tripProblem(input);
      if (p) return word(w.lang, ({ dates: "pDates", route: "pRoute", freight: "pFreight", creditNeedsCustomer: "chooseCustomer", got: "pGot", account: "pAccount", advance: "pAdvance", advanceNeedsDriver: "pDriver", hireVehicle: "truckNo", hireAmount: "pAmount", hireNow: "pAmount" } as const)[p]);
      return createTrip(input, item);
    }
    if (item.kind === "staff") {
      const person = w.staff.find((s) => s.id === item.party.id); if (!person) return word(w.lang, "failed");
      if (item.action !== "returned" && !account) return needAccount;
      return (await send(staffPlans(item, person, trip, account, pocketOf(person.id), NOTE), item)) ? null : word(w.lang, "failed");
    }
    let pocket = "";
    if (item.kind === "cost" && item.paidBy === "driver") {
      // The driver's pocket is opened before anything is written into it.
      pocket = (await w.pocket(item.driverId || trip?.driverId || "")) ?? "";
      if (!pocket) return word(w.lang, "failed");
    } else if (!account) return needAccount;
    return (await send(fleetPlans(item, trip, account, pocket), item)) ? null : word(w.lang, "failed");
  }

  async function write(only?: string) {
    if (busy) return; setBusy(true); setMsg(null);
    const money = new Map(w.tripBook().sheets.map((s) => [s.trip.id, { due: s.duePaise, left: s.unwrittenPaise }] as const));
    const made = new Map<string, LineTrip>(items.filter((x) => x.made).map((x) => [x.key, x.made as LineTrip]));
    const next: Item[] = []; let written = 0; let waiting = 0; let wrong = "";
    try {
      for (const item of items) {
        if (item.done || !("kind" in item) || (only && item.key !== only)) { next.push(item); continue; }
        if (mustChoose(item)) { waiting += 1; next.push(item); continue; }
        let trip: LineTrip | null = null;
        if (isFleetLine(item)) {
          const parent = item.parent ? items.find((x) => x.key === item.parent) : undefined;
          const on = !parent && item.trip && "id" in item.trip ? trips.find((x) => x.id === (item.trip as { id: string }).id) : undefined;
          trip = parent ? made.get(parent.key) ?? null : on ? { ...on, duePaise: money.get(on.id)?.due ?? 0, leftPaise: money.get(on.id)?.left ?? 0 } : null;
          // Its new trip was not written: it waits, so it is never put on the wrong trip.
          if (parent && !trip) { waiting += 1; next.push(item); continue; }
        }
        const result = await writeOne(item, trip);
        if (typeof result === "string") { wrong = wrong || result; next.push(item); continue; }
        if (result) made.set(item.key, result);
        written += 1; next.push({ ...item, done: true, ...(result ? { made: result } : {}) });
      }
    } catch { wrong = word(w.lang, "offline"); for (const item of items.slice(next.length)) next.push(item); }
    setItems(next); setBusy(false);
    if (written > 0) w.reload();
    if (written > 0 && next.every((x) => x.done || !("kind" in x))) setSaid("");
    setMsg(wrong ? { text: wrong, good: false } : written === 0 && waiting > 0 ? { text: t("Choose above first; then it can be saved.", "Pehle upar chuno, phir save hoga.", "पहले ऊपर चुनें, फिर सेव होगा।"), good: false }
      : { text: t(`${written} saved.`, `${written} save ho gaye.`, `${written} सेव हो गए।`), good: true });
  }

  /* ---- what a line says ---- */
  const way = (x: { way: "cash" | "upi" }) => (x.way === "upi" ? "UPI" : t("Cash", "Cash", "नकद"));
  const cat = (name: string | undefined) => categoryLabel(name ?? "", w.lang);
  function lines(item: Item): string[] {
    if (!("kind" in item)) return [];
    const rs = formatRupees(item.amountPaise); const who = (item.partyChoices?.length ?? 0) > 1 ? "?" : item.party?.name ?? "";
    if (!isFleetLine(item)) {
      const a = item as SpeakAction & { category?: string };
      switch (a.kind) {
        case "sale": return [t(`${rs} received (${way(a)})`, `${rs} aaye (${way(a)})`, `${rs} आए (${way(a)})`)];
        case "expense": return [t(`Spent ${rs} on ${cat(a.category ?? a.expenseCategory ?? options.defaultExpense ?? "Shop expenses")} (${way(a)})`, `${cat(a.category ?? a.expenseCategory ?? options.defaultExpense ?? "Shop expenses")} par ${rs} kharch (${way(a)})`, `${cat(a.category ?? a.expenseCategory ?? options.defaultExpense ?? "Shop expenses")} पर ${rs} खर्च (${way(a)})`)];
        case "udhaarGiven": return [t(`${rs} on udhaar to ${who}`, `${who} ko udhaar: ${rs}`, `${who} को उधार: ${rs}`)];
        case "udhaarBack": return [t(`${rs} received from ${who} (${way(a)})`, `${who} se ${rs} mile (${way(a)})`, `${who} से ${rs} मिले (${way(a)})`)];
        case "supplierPaid": return [t(`Paid ${rs} to ${who} (${way(a)})`, `${who} ko ${rs} diye (${way(a)})`, `${who} को ${rs} दिए (${way(a)})`)];
        default: return [t(`${rs} of goods on udhaar from ${who}`, `${who} se ${rs} ka maal udhaar`, `${who} से ${rs} का माल उधार`)];
      }
    }
    const vehicle = item.vehicleId ? t(`Vehicle ${numberOf(item.vehicleId)}`, `Gaadi ${numberOf(item.vehicleId)}`, `गाड़ी ${numberOf(item.vehicleId)}`) : "";
    const on = item.trip && "id" in item.trip ? trips.find((x) => x.id === (item.trip as { id: string }).id) : undefined;
    const where = [vehicle, item.parent ? t("Goes with the new trip above", "Upar wali nayi trip ke saath", "ऊपर वाली नई ट्रिप के साथ") : on ? `${t("Trip", "Trip", "ट्रिप")} ${on.number}: ${on.from} → ${on.to}` : ""].filter(Boolean).join(" · ");
    switch (item.kind) {
      case "trip": return [
        `${t("New trip", "Nayi trip", "नई ट्रिप")}: ${item.from} → ${item.to}`,
        [vehicle, item.driverId ? `${t("Driver", "Driver", "ड्राइवर")} ${staffName(item.driverId)}` : ""].filter(Boolean).join(" · "),
        item.amountPaise <= 0 ? t("Freight not said; add it later on the trip.", "Bhada nahi bola; baad mein trip par jod lena.", "भाड़ा नहीं बोला; बाद में ट्रिप पर जोड़ लें।")
          : item.mode === "credit" && item.party ? t(`Freight ${rs}, on udhaar to ${who}`, `Bhada ${rs}, ${who} par udhaar`, `भाड़ा ${rs}, ${who} पर उधार`)
            : item.mode === "received" ? t(`Freight ${rs}, received (${way(item)})`, `Bhada ${rs}, mil gaya (${way(item)})`, `भाड़ा ${rs}, मिल गया (${way(item)})`)
              : t(`Freight ${rs}, to be written later`, `Bhada ${rs}, baad mein likha jayega`, `भाड़ा ${rs}, बाद में लिखा जाएगा`),
        [item.quantity, item.unit, item.material].filter(Boolean).join(" "),
      ].filter(Boolean);
      case "cost": return [t(`Spent ${rs} on ${cat(item.category)} (${way(item)})`, `${cat(item.category)} par ${rs} kharch (${way(item)})`, `${cat(item.category)} पर ${rs} खर्च (${way(item)})`), where,
        item.paidBy === "driver" ? t(`${staffName(item.driverId) || "The driver"} paid it from the trip money`, `${staffName(item.driverId) || "Driver"} ne trip ke paise se diya`, `${staffName(item.driverId) || "ड्राइवर"} ने ट्रिप के पैसे से दिया`) : ""].filter(Boolean);
      case "staff": return [item.action === "returned" ? t(`${who} gave back ${rs}`, `${who} ne ${rs} wapas diye`, `${who} ने ${rs} वापस दिए`)
        : item.action === "salary" ? t(`Salary of ${rs} to ${who} (${way(item)})`, `${who} ko ${rs} salary (${way(item)})`, `${who} को ${rs} वेतन (${way(item)})`)
          : item.action === "bhatta" ? t(`Daily allowance of ${rs} to ${who} (${way(item)})`, `${who} ko ${rs} bhatta (${way(item)})`, `${who} को ${rs} भत्ता (${way(item)})`)
            : t(`Advance of ${rs} to ${who} (${way(item)})`, `${who} ko ${rs} advance (${way(item)})`, `${who} को ${rs} एडवांस (${way(item)})`), where].filter(Boolean);
      case "got": return [t(`${rs} received from ${who} (${way(item)})`, `${who} se ${rs} mile (${way(item)})`, `${who} से ${rs} मिले (${way(item)})`), where].filter(Boolean);
      default: return [t(`Freight of ${rs} received (${way(item)})`, `${rs} bhada mila (${way(item)})`, `${rs} भाड़ा मिला (${way(item)})`), where].filter(Boolean);
    }
  }
  /** The same, for the voice: a plate is said by its last four digits. */
  function heard(): Spoken {
    const open = items.filter((x) => "kind" in x && !x.done) as Array<Item & (FleetLine | SpeakAction)>;
    const one = (x: (typeof open)[number], v: "hi" | "en") => {
      const a = spokenRupees(x.amountPaise, v); const who = x.party?.name ?? "";
      const digits = isFleetLine(x) && x.vehicleId ? numberOf(x.vehicleId).replace(/\D/g, "").slice(-4).split("").join(" ") : "";
      if (isFleetLine(x) && x.kind === "trip") return v === "hi" ? `${digits ? `गाड़ी ${digits} की ` : ""}नई ट्रिप, ${x.from} से ${x.to}, ${x.amountPaise > 0 ? `भाड़ा ${a}` : "भाड़ा नहीं बोला"}` : `new trip${digits ? ` of vehicle ${digits}` : ""}, ${x.from} to ${x.to}, ${x.amountPaise > 0 ? `freight ${a}` : "freight not said"}`;
      if (isFleetLine(x) && x.kind === "staff") return v === "hi" ? `${who} ${x.action === "returned" ? "ने" : "को"} ${a}` : `${a} ${x.action === "returned" ? "from" : "to"} ${who}`;
      const out = x.kind === "cost" || x.kind === "expense" || x.kind === "supplierPaid" || x.kind === "udhaarGiven";
      return v === "hi" ? `${who ? `${who}, ` : ""}${a} ${out ? "गए" : "आए"}` : `${who ? `${who}, ` : ""}${a} ${out ? "out" : "in"}`;
    };
    const ask = open.some(mustChoose);
    return { hi: `${open.length} एंट्री समझी। ${open.slice(0, 6).map((x) => one(x, "hi")).join("। ")}।${ask ? " जहाँ पूछा गया है, वहाँ चुनें।" : " सही हो तो सेव दबाएँ।"}`,
      en: `${open.length} entries understood. ${open.slice(0, 6).map((x) => one(x, "en")).join(". ")}.${ask ? " Where it asks, choose." : " If right, press save."}` };
  }

  const pending = items.filter((x) => "kind" in x && !x.done);
  const example = packId === "transport"
    ? t("0847 Patna se Darbhanga freight 31600 Sanjay ji udhaar diesel 9500 toll 1200 Mahesh ko 2000 advance", "0847 Gaya se Darbhanga bhada 31600 Sanjay ji udhaar diesel 9500 toll 1200 Mahesh ko 2000 advance", "0847 गया से दरभंगा भाड़ा 31600 संजय जी उधार डीज़ल 9500 टोल 1200 महेश को 2000 एडवांस")
    : t("300 ki bikri upi, Ramesh ko 200 udhaar, bijli ka 800 kharcha", "300 ki bikri upi, Ramesh ko 200 udhaar, bijli ka 800 kharcha", "300 की बिक्री यूपीआई, रमेश को 200 उधार, बिजली का 800 खर्चा");
  const ask = "grid gap-1.5 text-xs text-muted"; const chips = "flex flex-wrap gap-2";
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted">{packId === "transport"
        ? t("Write the whole trip in one go: the last four digits of the vehicle, from where to where, the freight, then each cost. On a phone, press the mic on the keyboard and say it. Nothing is saved until you press Save.", "Poori trip ek saath likho: gaadi ke aakhri 4 number, kahan se kahan, bhada, phir har kharcha. Phone par keyboard ka mic dabakar bol do. Save dabane tak kuch save nahi hota.", "पूरी ट्रिप एक साथ लिखें: गाड़ी के आख़िरी 4 नंबर, कहाँ से कहाँ, भाड़ा, फिर हर खर्च। फ़ोन पर कीबोर्ड का माइक दबाकर बोल दें। सेव दबाने तक कुछ सेव नहीं होता।")
        : t("Write it as you would say it: the amount, and what it was for or whose it is. On a phone, press the mic on the keyboard and say it. Nothing is saved until you press Save.", "Jaise bolte ho waise likho: rakam, aur kis cheez ki ya kiski. Phone par keyboard ka mic dabakar bol do. Save dabane tak kuch save nahi hota.", "जैसे बोलते हैं वैसे लिखें: रकम, और किस चीज़ की या किसकी। फ़ोन पर कीबोर्ड का माइक दबाकर बोल दें। सेव दबाने तक कुछ सेव नहीं होता।")}</p>
      <textarea value={said} onChange={(e) => { setSaid(e.target.value); setMsg(null); }} rows={3} maxLength={1000} placeholder={example} aria-label={t("What happened", "Kya hua", "क्या हुआ")} className={`${field} min-h-24 py-3`} data-testid="speak-text" />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={understand} disabled={said.trim() === "" || busy} className={`${primary} min-h-12 px-6`} data-testid="speak-understand">{t("Understand", "Samjho", "समझें")}</button>
        {pending.length > 0 ? <ListenButton what={heard} lang={w.lang} /> : null}
      </div>
      {items.map((item) => {
        const isLine = "kind" in item; const fleet = isLine && isFleetLine(item) ? item : null; const said1 = lines(item);
        const people = (isLine ? item.partyChoices : undefined) ?? []; const waits = isLine && mustChoose(item);
        const tied = Boolean(item.parent && !items.find((x) => x.key === item.parent)?.done);
        const tripList = fleet && !fleet.parent && fleet.kind !== "trip" ? fleet.tripChoices ?? (fleet.trip && "id" in fleet.trip ? [fleet.trip.id] : []) : [];
        const tripNow = fleet?.trip && "id" in fleet.trip ? fleet.trip.id : "";
        const side = isLine && (item.kind === "cost" || item.kind === "expense") ? "expense" : null;
        const name = isLine && side ? (item as { category?: string; expenseCategory?: string }).category ?? (item as { expenseCategory?: string }).expenseCategory ?? options.defaultExpense ?? "Shop expenses" : "";
        return (
          <div key={item.key} className="grid gap-2.5 rounded-2xl border border-hairline bg-surface p-4" data-testid="speak-line">
            <p className="text-xs text-muted">“{item.text}”</p>
            {isLine ? <>
              {said1.map((l, i) => <p key={l} className={i === 0 ? `font-medium ${item.done ? "text-emerald-400" : ""}` : "text-sm text-muted"}>{i === 0 && item.done ? `✓ ${l}` : l}</p>)}
              {item.done ? null : <>
                {people.length > 1 ? <div className={ask}>{t("Who is it?", "Kaun?", "कौन?")}<div className={chips}>{people.map((p) => { const s = w.staff.find((x) => x.id === p.id); return <button key={p.id} type="button" onClick={() => chooseParty(item.key, p)} className={chipOf(false)}>{p.name}{s ? ` (${role(s.role)})` : ""}</button>; })}</div></div> : null}
                {fleet?.vehicleChoices && fleet.vehicleChoices.length > 1 ? <div className={ask}>{t("Which vehicle?", "Kaunsi gaadi?", "कौन सी गाड़ी?")}<div className={chips}>{fleet.vehicleChoices.map((id) => <button key={id} type="button" onClick={() => chooseVehicle(item.key, id)} className={chipOf(fleet.vehicleId === id)}>{numberOf(id)}</button>)}</div></div> : null}
                {tripList.length > 0 ? <div className={ask}>{t("Which trip?", "Kis trip ka?", "किस ट्रिप का?")}<div className={chips}>
                  {tripList.map((id) => { const x = trips.find((y) => y.id === id); return x ? <button key={id} type="button" onClick={() => patch(item.key, { trip: { id } })} className={chipOf(tripNow === id)}>{x.number} {x.from} → {x.to}</button> : null; })}
                  <button type="button" onClick={() => patch(item.key, { trip: null })} className={chipOf(tripNow === "")}>{t("No trip", "Kisi trip ka nahi", "किसी ट्रिप का नहीं")}</button></div></div> : null}
                {fleet?.kind === "trip" && fleet.amountPaise > 0 ? <div className={ask}>{t("How is the freight written?", "Bhada kaise likhna hai?", "भाड़ा कैसे लिखना है?")}<div className={chips}>
                  {(([...(fleet.party ? [["credit", t("On udhaar", "Udhaar par", "उधार पर")]] : []), ["received", t("Received", "Mil gaya", "मिल गया")], ["later", t("Write later", "Baad mein", "बाद में")]]) as Array<[FreightMode, string]>).map(([m, l]) => <button key={m} type="button" onClick={() => patch(item.key, { mode: m })} className={chipOf(fleet.mode === m)}>{l}</button>)}</div></div> : null}
                {fleet?.kind === "staff" && fleet.action !== "returned" ? <div className={ask}>{t("What was it given as?", "Kis naam se diya?", "किस नाम से दिया?")}<div className={chips}>
                  {([["advance", t("Advance", "Advance", "एडवांस")], ["salary", t("Salary", "Salary", "वेतन")], ["bhatta", t("Daily allowance", "Bhatta", "भत्ता")]] as Array<[StaffSaid, string]>).map(([a, l]) => <button key={a} type="button" onClick={() => patch(item.key, { action: a })} className={chipOf(fleet.action === a)}>{l}</button>)}</div></div> : null}
                <div className="grid grid-cols-2 gap-3">
                  {side ? <label className={ask}>{t("What for", "Kis cheez ka", "किस चीज़ का")}<select value={name} onChange={(e) => patch(item.key, { category: e.target.value })} className={field}>{[...new Set([name, ...categoriesFor(w.profile.packId ?? "kirana", "expense")])].map((c) => <option key={c} value={c}>{cat(c)}</option>)}</select></label> : null}
                  <label className={ask}>{t("Day", "Din", "दिन")}<input type="date" value={item.day} max={w.today} onChange={(e) => { if (e.target.value) patch(item.key, { day: e.target.value }); }} className={field} aria-label={dayWord(w.lang, item.day)} /></label>
                </div>
                {waits ? <p className="text-sm text-warning">{t("Choose above first; then it can be saved.", "Pehle upar chuno, phir save hoga.", "पहले ऊपर चुनें, फिर सेव होगा।")}</p> : null}
                <div className="flex gap-3">
                  {tied ? null : <button type="button" disabled={busy || waits} onClick={() => { void write(item.key); }} className={`${primary} min-h-11 flex-1 px-4`} data-testid="speak-save-one">{t("Save", "Save karo", "सेव करें")}</button>}
                  <button type="button" disabled={busy} onClick={() => skip(item.key)} className={`${button} min-h-11 flex-1`}>{t("Skip", "Chhodo", "छोड़ें")}</button>
                </div>
              </>}
            </> : <>
              <p className="font-medium text-warning">{(item as SpeakQuestion).problem === "amount" ? t("The amount was not understood. Write it in digits.", "Rakam samajh nahi aayi. Ank mein likho.", "रकम समझ नहीं आई। अंकों में लिखें।")
                : (item as SpeakQuestion).problem === "who" ? t("This name is not among your customers or suppliers. Add it first, or check the name.", "Ye naam aapke customer ya supplier mein nahi hai. Pehle jodo, ya naam check karo.", "यह नाम आपके ग्राहक या सप्लायर में नहीं है। पहले जोड़ें, या नाम जाँचें।")
                  : t("What it was for was not understood. Write a word for it, like diesel, toll, sale.", "Kis cheez ka tha, samajh nahi aaya. Ek shabd likho, jaise diesel, toll, bikri.", "किस चीज़ का था, समझ नहीं आया। एक शब्द लिखें, जैसे डीज़ल, टोल, बिक्री।")}</p>
              <div className="flex flex-wrap gap-3">
                {(item as SpeakQuestion).problem === "who" && (item as SpeakQuestion).name ? <button type="button" disabled={busy} onClick={() => { void addCustomer(item.key, (item as SpeakQuestion).name ?? ""); }} className={`${button} min-h-11`} data-testid="speak-add-customer">{t(`Add "${(item as SpeakQuestion).name}" as a new customer`, `"${(item as SpeakQuestion).name}" naya customer jodo`, `"${(item as SpeakQuestion).name}" नया ग्राहक जोड़ें`)}</button> : null}
                <button type="button" onClick={() => skip(item.key)} className={`${button} min-h-11`}>{t("Skip", "Chhodo", "छोड़ें")}</button>
              </div>
            </>}
          </div>
        );
      })}
      {pending.length > 1 ? <button type="button" disabled={busy} onClick={() => { void write(); }} className={`${primary} min-h-12 w-full px-6`} data-testid="speak-save-all">{busy ? word(w.lang, "saving") : t(`Save all ${pending.length}`, `Sab ${pending.length} save karo`, `सब ${pending.length} सेव करें`)}</button> : null}
      {msg ? <p role={msg.good ? "status" : "alert"} className={`text-sm ${msg.good ? "text-emerald-400" : "text-red-400"}`}>{msg.text}</p> : null}
    </div>
  );
}

/** The way in: one button, on the trips page and on a business's home. */
export function SpeakEntry() {
  const w = useWork(); const t = useSay(); const [open, setOpen] = useState(false);
  if (!isBusiness(w.profile)) return null;
  const title = t("Say it and it is written", "Bol ke likho", "बोलकर लिखें");
  return <>
    <button type="button" onClick={() => setOpen(true)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-hairline-strong bg-surface px-4 py-3 text-left" data-testid="speak-open">
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Mic className="size-5" /></span>
      <span className="grid"><span className="font-medium">{title}</span><span className="text-sm text-muted">{w.profile.packId === "transport"
        ? t("A whole trip with its costs, in one line", "Poori trip aur uske kharche, ek line mein", "पूरी ट्रिप और उसके खर्च, एक लाइन में")
        : t("Sales, expenses and udhaar, in one line", "Bikri, kharcha aur udhaar, ek line mein", "बिक्री, खर्च और उधार, एक लाइन में")}</span></span>
    </button>
    {open ? <Sheet title={title} onClose={() => setOpen(false)} wide><SpeakPanel /></Sheet> : null}
  </>;
}
