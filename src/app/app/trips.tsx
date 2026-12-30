"use client";

/**
 * A trip, new or being put right (S113): one form for both, so what can be
 * written can also be corrected. Freight follows quantity and rate until
 * another is typed. A correction reaches the money already written for the
 * trip: the freight entry's amount, and whose and which truck's it is.
 */
import { toPayWith } from "@/lib/app/saved";
import { hasPhotos, movePhotos } from "@/lib/app/photos";
import { onlyDriver } from "@/lib/app/staffTags";
import { useState } from "react";

import { buildTrip, hisPaise, hiredPart, linePaise, tripProblem, type BillLineInput, type TripInput } from "@/lib/app/business";
import { labelMoney, tagsOf } from "@/lib/app/books";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { dayOf } from "@/lib/app/report";
import { tripFixes } from "@/lib/app/tripFix";
import { newItem, recordId, removeItem, timeOf, withRecord } from "@/lib/app/writes";
import { word, type WordKey } from "@/lib/app/words";
import { primary, type TripRow } from "./details";
import { field } from "./entry";
import { AccountOptions, fromRows, OwnLines, toRows, type OwnRow } from "./pieces";
import { HIRED, HiredFields } from "./supply";
import { hireState, type Hire } from "@/lib/app/core/supplyHelp";
import { hasAllSince, useSay, useWork } from "./work";

const UNITS = ["ton", "kg", "quintal", "cft", "brass", "nos", "trip", "litre"];
const CASH = "cash"; const NEW_ONE = "new";

export function TripForm({ trip, raw = null, extra, billed = false, vehicles, onDone }: { trip: TripRow | null; /** The trip as it is kept. */ raw?: unknown; extra?: unknown; billed?: boolean; vehicles: ReadonlyArray<{ id: string; number?: string }>; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const k = (x: WordKey) => word(w.lang, x);
  const own0 = toPayWith(w.accounts.filter((a) => !a.driverId)); const only = own0.length === 1 ? own0[0]?.id ?? "" : "";
  const blank = (): TripInput => ({ date: w.today, vehicleId: "", customerId: "", customerName: "", from: "", to: "", material: "", quantity: "", unit: "ton", rate: "", freight: "", freightMode: "credit", accountId: only, rst: "", challan: "", driverId: "", advance: "", advanceFrom: only, got: "", khalasiId: "", endDate: "" });
  const was0 = (raw && typeof raw === "object" ? raw : {}) as { vehicle?: unknown; deal?: unknown; hire?: Hire; fullFreight?: unknown };
  const hired0: Partial<TripInput> = trip && !trip.vehicleId && was0.hire ? { hired: true, deal: was0.deal === "commission" ? "commission" : "hire", hireVehicle: String(was0.vehicle ?? ""), hireOwner: hireState(was0.hire).owner, hireAmount: String(was0.hire.amount ?? ""), fullFreight: String(was0.fullFreight ?? "") } : {};
  const [f, setF] = useState<TripInput>(() => (trip ? { ...blank(), date: trip.date, vehicleId: trip.vehicleId, customerId: trip.customerId, customerName: trip.customerName, from: trip.from, to: trip.to, material: trip.material, quantity: trip.quantity, unit: trip.unit || "ton", rate: trip.rate, freight: trip.freight, rst: trip.rst, challan: trip.challan, driverId: trip.driverId, khalasiId: trip.khalasiId, endDate: trip.endDate, ...hired0 } : blank()));
  const [who, setWho] = useState(trip?.customerId ?? ""); const [name, setName] = useState(""); const [phone, setPhone] = useState("");
  const [own, setOwn] = useState<OwnRow[]>(() => toRows(extra));
  // The same trip and entries however often Save is pressed: nothing is written twice after a lost answer.
  const [ids, setIds] = useState(() => ({ trip: recordId(), at: new Date().toISOString(), entries: Array.from({ length: 5 }, () => crypto.randomUUID()) }));
  const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const customers = w.people.filter((p) => p.partyType !== "supplier" && !w.staffIds.has(p.id)); const drivers = w.staff.filter((s) => s.role !== "khalasi"); const helpers = w.staff.filter((s) => s.role === "khalasi");
  const [done, setDone] = useState("");
  const set = (patch: Partial<TripInput>) => { setMsg(null); setDone(""); setF((x) => ({ ...x, ...patch })); };
  const work = (patch: Partial<TripInput>) => { setMsg(null); setDone(""); setF((x) => { const n = { ...x, ...patch }; const p = linePaise({ quantity: n.quantity, rate: n.rate } as BillLineInput); return p ? { ...n, ...(n.hired && n.deal === "commission" ? { fullFreight: String(p / 100) } : { freight: String(p / 100) }) } : n; }); };

  const old = trip ? labelMoney(w.entries, `trip:${trip.id}`).rows : [];
  const earning = old.filter((e) => !tagsOf(e.tags).some((x) => x.startsWith("staff:")) && (e.type === "income" || (e.type === "lend" && !e.accountId)));
  const now = rupeesToPaise(f.freight) ?? 0; const was = trip ? rupeesToPaise(trip.freight) ?? 0 : 0;
  const single = trip && earning.length === 1 ? earning[0] : undefined;
  const follows = Boolean(single && (Math.round(Number(single.amount)) === was || (single.note ?? "").startsWith("Freight ")));
  const written = earning.reduce((s, e) => s + Math.round(Number(e.amount) || 0), 0);

  // S116: a trip written as fully paid can be put right when only a part was given, or nothing yet.
  const canSplit = Boolean(single && single.type === "income" && follows && !billed); const [split, setSplit] = useState("");
  const asksMoney = !trip || earning.length === 0 || (canSplit && split !== "");

  function choose(v: string) { setWho(v); const c = customers.find((x) => x.id === v); set({ customerId: c?.id ?? "", customerName: c?.name ?? "", ...(v === CASH && (f.freightMode === "credit" || f.freightMode === "part") ? { freightMode: "received" as const } : {}) }); }
  async function save() {
    const typed = name.replace(/\s+/g, " ").trim();
    if (who === NEW_ONE && typed.length < 2) { setMsg(t("Write the customer's name.", "Customer ka naam likho.", "ग्राहक का नाम लिखें।")); return; }
    const draft: TripInput = { ...f, extra: fromRows(own), ...(who === NEW_ONE ? { customerId: "new", customerName: typed } : {}), ...(asksMoney ? {} : { freightMode: "later" as const, advance: "" }) };
    // The question is not asked when the driver got all of it, or there is no driver.
    if (!driver || draft.accountId.startsWith("drv:") || w.accounts.some((x) => x.id === draft.accountId && x.driverId)) draft.hisPart = "";
    // A trip being put right may still have no freight.
    const p = tripProblem(trip && now === 0 ? { ...draft, freightMode: "later" } : draft);
    if (p) { setMsg(k(({ dates: "pDates", route: "pRoute", freight: "pFreight", creditNeedsCustomer: "chooseCustomer", got: "pGot", his: "pHis", account: "pAccount", advance: "pAdvance", advanceNeedsDriver: "pDriver", hireVehicle: "truckNo", hireAmount: "pAmount", hireNow: "pAmount" } as const)[p]) + (p === "hireVehicle" ? t(": write it", " likho", " लिखें") : p === "hireAmount" || p === "hireNow" ? ` (${t("truck owner's hire", "gaadi maalik ka kiraya", "गाड़ी मालिक का किराया")})` : "")); return; }
    if (single && !single.accountId && !draft.customerId) { setMsg(t("Its freight is on udhaar, so it needs a customer.", "Iska bhaada udhaar par hai, isliye customer chahiye.", "इसका भाड़ा उधार पर है, इसलिए ग्राहक चाहिए।")); return; }
    if (trip && !hasAllSince(w, trip.date)) { setMsg(k("inApp")); return; }
    setBusy(true); setMsg(null);
    try {
      if (who === NEW_ONE) {
        const made = await w.addParty(typed, phone.trim(), "customer");
        if (!made) { setMsg(k("failed")); return; }
        draft.customerId = made; setWho(made); setF((x) => ({ ...x, customerId: made, customerName: typed }));
      }
      // The driver's pocket is opened before anything is written into it.
      if (draft.driverId && (draft.accountId.startsWith("drv:") || hisPaise(draft) > 0 || (!trip && (rupeesToPaise(draft.advance) ?? 0) > 0))) {
        const made = await w.pocket(draft.accountId.startsWith("drv:") ? draft.accountId.slice(4) : draft.driverId);
        if (!made) { setMsg(k("failed")); return; }
        draft.pocketId = made; if (draft.accountId.startsWith("drv:")) draft.accountId = made;
      }
      const problem = trip ? await correct(trip, draft) : await create(draft);
      if (problem) { setMsg(problem); w.reload(); return; }
      w.reload(); if (trip) onDone(); else setDone(`${number}: ${k("saved")}`);
      if (!trip) { setF(blank()); setWho(""); setName(""); setPhone(""); setOwn([]); setIds({ trip: recordId(), at: new Date().toISOString(), entries: Array.from({ length: 5 }, () => crypto.randomUUID()) }); }
    } catch { setMsg(k("offline")); } finally { setBusy(false); }
  }
  let number = "";
  const items = (entries: ReturnType<typeof buildTrip>["entries"], date: string) => entries.map((e, i) => newItem(e, { profile: w.profile, id: ids.entries[i] ?? crypto.randomUUID(), at: timeOf(date, w.today, ids.at), now: ids.at }));

  async function create(d: TripInput): Promise<string | null> {
    let built: ReturnType<typeof buildTrip> | null = null;
    const ok = await w.change("trips.json", (raw) => {
      const file = (raw && typeof raw === "object" ? raw : {}) as { nextSeq?: unknown; trips?: unknown }; const list = Array.isArray(file.trips) ? (file.trips as Array<{ id?: string; number?: string } | null>) : [];
      const at = list.findIndex((x) => x?.id === ids.trip); const next = Math.max(1, Math.floor(Number(file.nextSeq) || 1));
      const seq = at >= 0 ? Number(/(\d+)$/.exec(list[at]?.number ?? "")?.[1]) || next : next;
      built = buildTrip(d, seq, w.profile, ids.trip);
      return { ...file, nextSeq: at >= 0 ? next : next + 1, trips: at >= 0 ? list.map((x, i) => (i === at ? built?.trip : x)) : [...list, built.trip] };
    });
    const made = built as ReturnType<typeof buildTrip> | null;
    if (!ok || !made) return k("failed");
    number = String(made.trip.number);
    return (await w.push(items(made.entries, d.date))) ? null : t("The trip is saved, but its money was not. Press Save again.", "Trip save hui, par paisa nahi juda. Phir se Save dabao.", "ट्रिप सेव हुई, पर पैसा नहीं जुड़ा। फिर से सेव दबाएँ।");
  }

  async function correct(was0: TripRow, d: TripInput): Promise<string | null> {
    number = was0.number;
    const undo = canSplit && split !== "" && single ? single : null;
    const fix = tripFixes(undo ? old.filter((e) => e.id !== undo.id) : old, { tripId: was0.id, freightEntryId: !undo && follows && now > 0 ? single?.id ?? "" : "", freightPaise: now, vehicleId: d.vehicleId, was: { vehicleId: was0.vehicleId, customerId: was0.customerId }, customerId: d.customerId }, { now: new Date().toISOString(), today: w.today, dayOf, newId: () => crypto.randomUUID() });
    const fresh = asksMoney && now > 0 && d.freightMode !== "later" ? items(buildTrip({ ...d, advance: "" }, Number(/(\d+)$/.exec(was0.number)?.[1]) || 1, w.profile, was0.id).entries, d.date) : [];
    if (fix.items.length + fresh.length > 0 && !(await w.push([...fix.items, ...fresh, ...(undo ? [removeItem(undo, new Date().toISOString())] : [])]))) return k("failed");
    if (fix.moved.length > 0) {
      if (hasPhotos(w.file("photos.json"), fix.moved.map(([from]) => from))) await w.change("photos.json", (x) => movePhotos(x, fix.moved));
    }
    return (await w.change("trips.json", (x) => withRecord(x, "trips", was0.id, (r) => {
      const next: Record<string, unknown> = { ...r, date: d.date, vehicleId: d.vehicleId, customerId: d.customerId, customerName: d.customerName, driverId: d.driverId, khalasiId: d.khalasiId ?? "", ...(d.endDate ? { endDate: d.endDate, status: "closed" } : { endDate: "" }), from: d.from.trim(), to: d.to.trim(), material: d.material.trim(), quantity: d.quantity.trim(), unit: d.unit, rate: d.rate.replace(/,/g, "").trim(), freight: d.freight.replace(/,/g, "").trim(), extra: d.extra ?? {} };
      const lr = (r.extra as Record<string, unknown> | undefined)?.["LR no"]; if (lr) (next.extra as Record<string, unknown>)["LR no"] = lr;
      for (const s of ["rst", "challan"] as const) { const v = d[s].trim(); if (v) next[s] = v; else delete next[s]; }
      for (const s of ["vehicle", "deal", "hire", "fullFreight"]) if (d.hired || hired0.hired) delete next[s];
      Object.assign(next, hiredPart(d, (r.hire ?? null) as Hire | null));
      if (next.quantity !== r.quantity) { delete next.gross; delete next.tare; }
      return next;
    }))) ? null : k("failed");
  }

  const label = "grid min-w-0 gap-1.5 text-sm text-muted";
  const input = (x: "from" | "to" | "material" | "rst" | "challan", l: string, max: number) => <label className={label}>{l}<input value={f[x]} onChange={(e) => set({ [x]: e.target.value })} maxLength={max} className={field} /></label>;
  const takesMoney = asksMoney && (f.freightMode === "received" || f.freightMode === "part"); const driver = w.staff.find((s) => s.id === f.driverId); const pocket = w.accounts.find((a) => a.driverId === f.driverId && f.driverId !== ""); const held = Math.round(Number(pocket?.currentBalance) || 0);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!busy) void save(); }}>
      <p className="mb-3 rounded-xl bg-white/[0.04] px-3 py-2.5 text-sm text-muted">{t("Do not want a line in the PDF, such as RST or challan? Leave it empty or write \"no\" in it.", "Koi line PDF mein nahi chahiye, jaise RST ya challan? Use khaali chhodo ya usme \"no\" likh do.", "कोई लाइन PDF में नहीं चाहिए, जैसे RST या चालान? उसे ख़ाली छोड़ें या उसमें \"no\" लिख दें।")}</p>
      <div className={`grid grid-cols-2 gap-3 ${trip ? "" : "lg:grid-cols-4"}`}>
        <label className={label}>{t("Trip started on", "Trip kab shuru hui", "ट्रिप कब शुरू हुई")}<input type="date" value={f.date} onChange={(e) => { if (e.target.value) set({ date: e.target.value }); }} className={field} /></label>
        <label className={label}>{t("Finished on (if over)", "Kab khatam hui (ho gayi to)", "कब ख़त्म हुई (हो गई तो)")}<input type="date" value={f.endDate ?? ""} min={f.date} max={w.today} onChange={(e) => set({ endDate: e.target.value })} className={field} /></label>
        {input("from", k("tFrom"), 60)}{input("to", k("tTo"), 60)}
        <label className={label}>{k("vehicle")}<select value={f.hired ? HIRED : f.vehicleId} onChange={(e) => { if (e.target.value === HIRED) { set({ hired: true, deal: f.deal ?? "hire", vehicleId: "", driverId: "", khalasiId: "", advance: "" }); return; } const d = trip ? "" : onlyDriver(w.staff, e.target.value); set({ hired: false, vehicleId: e.target.value, ...(d ? { driverId: d } : {}) }); }} className={field}><option value="">{k("none")}</option>{f.vehicleId && !vehicles.some((v) => v.id === f.vehicleId) ? <option value={f.vehicleId}>{f.vehicleId}</option> : null}{vehicles.map((v) => <option key={v.id} value={v.id}>{v.number ?? v.id}</option>)}<option value={HIRED}>{t("Somebody else's truck", "Dusre ki gaadi", "दूसरे की गाड़ी")}</option></select></label>
        {f.hired ? <HiredFields f={f} set={set} isNew={!trip} /> : null}
        <label className={`${label} col-span-2`}>{f.hired && f.deal === "commission" ? t("Who gives me the commission?", "Commission kaun dega?", "कमीशन कौन देगा?") : k("customer")}
          <select value={who} onChange={(e) => choose(e.target.value)} className={field}>
            <option value="">{k("chooseCustomer")}</option><option value={NEW_ONE}>{k("newCustomer")}</option><option value={CASH}>{t("Cash sale (no customer)", "Cash sale (bina customer)", "नकद बिक्री (बिना ग्राहक)")}</option>
            {f.customerId && f.customerId !== "new" && !customers.some((c) => c.id === f.customerId) ? <option value={f.customerId}>{f.customerName}</option> : null}{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
        {who === NEW_ONE ? <><label className={label}>{t("New customer's name", "Naye customer ka naam", "नए ग्राहक का नाम")}<input value={name} autoFocus onChange={(e) => { setMsg(null); setName(e.target.value); }} maxLength={80} className={field} /></label><label className={label}>{k("phone")}<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" maxLength={15} className={field} /></label></> : null}
        {input("material", k("material"), 40)}
        <label className={label}>{k("qty")}<input value={f.quantity} onChange={(e) => work({ quantity: e.target.value })} inputMode="decimal" className={field} /></label>
        <label className={label}>{k("unit")}<select value={f.unit} onChange={(e) => set({ unit: e.target.value })} className={field}>{[...new Set([...UNITS, f.unit])].map((u) => <option key={u}>{u}</option>)}</select></label>
        <label className={label}>{k("rate")}<input value={f.rate} onChange={(e) => work({ rate: e.target.value })} inputMode="decimal" className={field} /></label>
        <label className={label}>{f.hired && f.deal === "commission" ? t("My commission (₹)", "Mera commission (₹)", "मेरा कमीशन (₹)") : k("freightRs")}<input value={f.freight} onChange={(e) => set({ freight: e.target.value })} inputMode="decimal" className={`${field} font-medium`} /></label>
        {asksMoney || canSplit ? <label className={`${label} col-span-2`}>{k("freightHow")}<select value={canSplit && split === "" ? "received" : f.freightMode} onChange={(e) => { const v = e.target.value as TripInput["freightMode"]; if (canSplit) { setSplit(v === "received" ? "" : v); set({ freightMode: v, accountId: f.accountId || single?.accountId || "" }); } else set({ freightMode: v }); }} className={field}>
          {who === CASH ? null : <option value="credit">{t("Nothing yet, all on udhaar", "Abhi kuch nahi mila, poora udhaar", "अभी कुछ नहीं मिला, पूरा उधार")}</option>}<option value="received">{t("Full amount received", "Poora paisa mil gaya", "पूरा पैसा मिल गया")}</option>{who === CASH ? null : <option value="part">{t("Part received, rest on udhaar", "Kuch mila, baaki udhaar", "कुछ मिला, बाकी उधार")}</option>}{canSplit ? null : <option value="later">{k("fLater")}</option>}</select></label> : null}
        {asksMoney && f.freightMode === "part" ? <label className={label}>{t("Received now (₹)", "Abhi kitna mila (₹)", "अभी कितना मिला (₹)")}<input value={f.got ?? ""} onChange={(e) => set({ got: e.target.value })} inputMode="decimal" className={field} />{(rupeesToPaise(f.got ?? "") ?? 0) > 0 && now > (rupeesToPaise(f.got ?? "") ?? 0) ? <span className="text-xs text-warning">{t("Left on udhaar", "Udhaar rahega", "उधार रहेगा")}: {formatRupees(now - (rupeesToPaise(f.got ?? "") ?? 0))}</span> : null}</label> : null}
        {takesMoney ? <label className={`${label} content-start`}>{t("Who got it, and where?", "Kisko mila, kahan aaya?", "किसको मिला, कहाँ आया?")}<select value={f.accountId} onChange={(e) => set({ accountId: e.target.value })} className={field}><option value="">{k("chooseAccount")}</option><AccountOptions lang={w.lang} accounts={w.accounts.filter((a) => !a.driverId || a.driverId === f.driverId || a.id === f.accountId)} drivers={driver ? [driver] : []} /></select>{!driver && !f.hired ? <span className="text-xs">{t("Paid to the driver? Choose the driver below first.", "Driver ko mila? Pehle neeche driver chuno.", "ड्राइवर को मिला? पहले नीचे ड्राइवर चुनें।")}</span> : null}</label> : null}
        {takesMoney && driver && f.accountId !== "" && !f.accountId.startsWith("drv:") && !w.accounts.some((x) => x.id === f.accountId && x.driverId) ? <label className={`${label} content-start`}>{t(`Of this, how much did ${driver.name} get? (₹)`, `Isme se ${driver.name} ko kitna mila? (₹)`, `इसमें से ${driver.name} को कितना मिला? (₹)`)}<input value={f.hisPart ?? ""} onChange={(e) => set({ hisPart: e.target.value })} inputMode="decimal" className={field} /><span className="text-xs">{t("Leave it empty if all of it came to you.", "Poora aapko mila to khaali chhodo.", "पूरा आपको मिला तो ख़ाली छोड़ें।")}</span></label> : null}
        {input("rst", k("rst"), 20)}{input("challan", k("challanNo"), 20)}
        {f.hired ? null : <label className={label}>{k("driver")}<select value={f.driverId} onChange={(e) => set(e.target.value ? { driverId: e.target.value } : { driverId: "", advance: "", ...(f.accountId.startsWith("drv:") || w.accounts.some((a) => a.id === f.accountId && a.driverId) ? { accountId: only } : {}) })} className={field}><option value="">{k("none")}</option>{f.driverId && !drivers.some((d) => d.id === f.driverId) ? <option value={f.driverId}>{w.people.find((p) => p.id === f.driverId)?.name ?? "-"}</option> : null}{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
        {!f.hired && (helpers.length > 0 || f.khalasiId) ? <label className={label}>{t("Helper (khalasi)", "Khalasi", "ख़लासी")}<select value={f.khalasiId ?? ""} onChange={(e) => set({ khalasiId: e.target.value })} className={field}><option value="">{k("none")}</option>{f.khalasiId && !helpers.some((d) => d.id === f.khalasiId) ? <option value={f.khalasiId}>{w.people.find((p) => p.id === f.khalasiId)?.name ?? "-"}</option> : null}{helpers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label> : null}
        {!trip && driver ? <div className={`col-span-2 grid gap-3 rounded-xl border border-hairline-strong p-3 ${trip ? "" : "lg:col-span-4"} sm:grid-cols-2`}>
          {held !== 0 ? <p className="text-sm sm:col-span-2">{held > 0 ? t(`${formatRupees(held)} is still with ${driver.name} from before. It carries into this trip by itself.`, `${driver.name} ke paas pehle ka ${formatRupees(held)} bacha hai. Wo is trip mein apne aap jud jayega.`, `${driver.name} के पास पहले का ${formatRupees(held)} बचा है। वह इस ट्रिप में अपने आप जुड़ जाएगा।`) : t(`${driver.name} spent ${formatRupees(-held)} of his own before. You owe him that.`, `${driver.name} ne pehle apna ${formatRupees(-held)} lagaya tha, wo use dena hai.`, `${driver.name} ने पहले अपना ${formatRupees(-held)} लगाया था, वह उसे देना है।`)}</p> : null}
          <label className={label}>{t(`Money given to ${driver.name} now (₹)`, `${driver.name} ko abhi kitna diya (₹)`, `${driver.name} को अभी कितना दिया (₹)`)}<input value={f.advance} onChange={(e) => set({ advance: e.target.value })} inputMode="decimal" className={field} /></label>
          {(rupeesToPaise(f.advance) ?? 0) > 0 ? <label className={label}>{t("From which account", "Kis account se diya", "किस खाते से दिया")}<select value={f.advanceFrom ?? ""} onChange={(e) => set({ advanceFrom: e.target.value })} className={field}><option value="">{k("chooseAccount")}</option>{own0.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label> : null}
          {held + (rupeesToPaise(f.advance) ?? 0) > 0 ? <p className="text-sm text-muted sm:col-span-2">{t("He starts with", "Trip shuru karega", "ट्रिप शुरू करेगा")}: <b className="tabular-nums text-foreground">{formatRupees(held + (rupeesToPaise(f.advance) ?? 0))}</b></p> : null}
        </div> : null}
      </div>
      <div className="mt-3"><OwnLines lang={w.lang} rows={own} onRows={setOwn} /></div>
      {trip && !asksMoney && now !== was ? <p className="mt-3 text-sm text-warning">{follows ? t(`The freight entry will change from ${formatRupees(written)} to ${formatRupees(now)}.`, `Bhaade ki entry ${formatRupees(written)} se ${formatRupees(now)} ho jayegi.`, `भाड़े की एंट्री ${formatRupees(written)} से ${formatRupees(now)} हो जाएगी।`) : t(`${formatRupees(written)} is already written for this trip and stays as it is.`, `Is trip mein ${formatRupees(written)} pehle se likha hai, wo waisa hi rahega.`, `इस ट्रिप में ${formatRupees(written)} पहले से लिखा है, वह वैसा ही रहेगा।`)}</p> : null}
      {billed ? <p className="mt-3 text-sm text-warning">{t("This trip is on a supply bill. Correct the bill too.", "Ye trip supply bill par hai. Bill bhi theek karna.", "यह ट्रिप सप्लाई बिल पर है। बिल भी ठीक करें।")}</p> : null}
      {done ? <p role="status" className="mt-3 text-sm text-emerald-400">{done}</p> : null}
      {msg ? <p role="alert" className="mt-3 text-sm text-red-400">{msg}</p> : null}
      <button type="submit" disabled={busy} className={`${primary} mt-4 min-h-12 w-full px-6 ${trip ? "" : "sm:w-auto"}`}>{busy ? k("saving") : trip ? t("Save", "Save karo", "सेव करें") : k("saveTrip")}</button>
    </form>
  );
}
