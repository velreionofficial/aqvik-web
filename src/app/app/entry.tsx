"use client";

/**
 * Writing an entry on the website (S109): four buttons, the amount, what it
 * was for or whose udhaar it is. The rules are the app's (lib/app/overview).
 */
import { toPayWith } from "@/lib/app/saved";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

import { categoryName, type Flow } from "@/lib/app/categories";
import { qtyNote } from "@/lib/app/tripFix";
import { entryEvent, entryProblem, needsAccount, type EntryKind, type EntryEvent, type OParty } from "@/lib/app/overview";
import { formatRupees, isBusiness, profileName, rupeesToPaise, tagsFor, type Profile, type PackId } from "@/lib/app/profiles";
import { word, type Lang, type WordKey } from "@/lib/app/words";
import { tagValue } from "@/lib/app/books";
import { isEmi, onlyDriver, staffTags, wageOf, type Member } from "@/lib/app/staffTags";
import { PhotoPick } from "./photos";
import { AccountOptions, CategoryField, TYPED } from "./pieces";

export interface EntrySource {
  lang: Lang; profile: Profile; accounts: ReadonlyArray<{ id: string; name: string; type?: string; driverId?: string }>; parties: readonly OParty[]; today: string;
  /** S114: the trucks and the people an entry can be for, and the tags a cost of that truck carries. */
  vehicles: ReadonlyArray<{ id: string; number: string; emiAmount: string }>; staff: readonly Member[]; costTags: (vehicleId: string) => string[];
  /** Sends one entry; false when it was refused. Throws when there is no connection. */
  send: (event: EntryEvent) => Promise<boolean>;
  /** Adds a person to this profile and gives their id, null when refused. */
  addPerson: (name: string, phone: string, kind?: "customer" | "supplier" | "person") => Promise<string | null>;
  /** The id of a kind the person typed, added to the account when it is new; null when refused. */
  addCategory: (typed: string, packId: PackId, kind: Flow) => Promise<string | null>;
  /** S117: a driver's own pocket, opened when it is first needed. */
  pocket: (staffId: string) => Promise<string | null>;
  /** S118: photos kept with the entry once it is saved; the sentence that says what went wrong, or null. */
  attach: (entryId: string, files: readonly File[]) => Promise<string | null>;
  onDone: () => void;
}
/** `tags` go on the entry (its vehicle or trip) and `about` says whose it is. */
export interface EntryStart { kind: EntryKind; partyId?: string; tags?: string[]; about?: string; amount?: string; category?: string; /** Whose wage it is unless another is chosen. */ staffId?: string; /** The account to start on. */ accountId?: string }

export const field = "h-11 w-full min-w-0 rounded-xl border border-hairline-strong bg-background px-3 text-base text-foreground outline-none placeholder:text-muted-dim focus-visible:border-primary sm:text-sm";
const KINDS: readonly EntryKind[] = ["income", "expense", "lent", "back", "owed", "paid"];
const KIND_WORD: Record<EntryKind, WordKey> = { income: "in", expense: "out", lent: "lent", back: "back", owed: "owed", paid: "paid" };

export function EntryForm({ source: s, start, autoFocus = false }: { source: EntrySource; start?: EntryStart; autoFocus?: boolean }) {
  const w = (k: WordKey) => word(s.lang, k);
  const business = isBusiness(s.profile);
  const from = s.parties.find((p) => p.id === start?.partyId);
  const [kind, setKind] = useState<EntryKind>(start?.kind ?? "income");
  const [home, setHome] = useState(false);
  const [amount, setAmount] = useState(start?.amount ?? "");
  const [accountId, setAccountId] = useState(start?.accountId ?? "");
  const [category, setCategory] = useState(start?.category ?? "");
  const [who, setWho] = useState(from?.name ?? "");
  const [partyId, setPartyId] = useState(from?.id ?? "");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState(s.today);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // Kept until the entry is saved: pressing Save again after a lost answer sends the same entry, not a second one.
  const [typedKind, setTypedKind] = useState(""); const [qty, setQty] = useState(""); const [rate, setRate] = useState(""); const [unit, setUnit] = useState(""); const [askQty, setAskQty] = useState(false);
  const [veh, setVeh] = useState<string | null>(null); const [crew, setCrew] = useState<string | null>(null); const filled = useRef("");
  const [files, setFiles] = useState<File[]>([]);
  const id = useRef("");
  // Whose book it goes into. Udhaar is always the open profile's own.
  const inBusiness = business && !home;
  const person = kind !== "income" && kind !== "expense";
  // Whom the open kind is about: customers for what is given, suppliers (and anyone already owed) for what is taken.
  const toUs = kind === "lent" || kind === "back";
  const dueOf = (p: OParty) => (toUs ? p.netPaise ?? 0 : -(p.netPaise ?? 0));
  const parties = s.parties.filter((p) => (p.partyType === "supplier") !== toUs || dueOf(p) > 0 || p.id === start?.partyId);
  const wantsAccount = needsAccount(kind, inBusiness);
  // The only account there is needs no choosing.
  const own = toPayWith(s.accounts.filter((a) => !a.driverId)); const account = accountId || (own.length === 1 ? own[0]?.id ?? "" : "");
  const drivers = inBusiness && s.vehicles.length > 0 ? s.staff.filter((x) => x.role !== "other") : [];

  const typed = who.trim().toLowerCase();
  const same = parties.filter((p) => p.name.trim().toLowerCase() === typed);
  const chosen = parties.find((p) => p.id === partyId) ?? (same.length === 1 ? same[0] : undefined);
  const pool = (kind === "back" && !inBusiness) || kind === "paid" ? parties.filter((p) => dueOf(p) > 0) : parties;
  const offers = chosen ? [] : pool.filter((p) => typed === "" ? dueOf(p) > 0 : p.name.toLowerCase().includes(typed) || (p.phone ?? "").includes(typed)).slice(0, 5);
  const isNew = (kind === "lent" || kind === "owed" || (kind === "back" && inBusiness)) && !chosen && same.length === 0 && who.trim().length >= 2;
  const flow: Flow = kind === "income" ? "income" : "expense"; const packFor: PackId = home || !business ? (business ? "salaried" : s.profile.packId) : s.profile.packId;
  // Diesel and material are bought by a rate: those two ask for it straight away, the rest when wanted.
  const named = categoryName(category) ?? ""; const byRate = kind === "expense" && !person && (askQty || /Diesel|Stock purchase|\/ Material$|\/ Fuel$|Cattle feed/.test(named));
  const unitNow = unit || (/Diesel|Fuel/.test(named) ? "L" : /Stock purchase|Material/.test(named) ? "ton" : "nos");
  // S114: which truck, and whose. A driver's pay goes to the truck's own driver, and choosing the driver brings the truck, until another is chosen.
  const ownTruck = tagValue(start?.tags ?? null, "veh:") ?? ""; const labels = inBusiness && !person;
  const wage = labels && kind === "expense" ? wageOf(named) : null;
  const askTruck = labels && !start?.tags && s.vehicles.length > 0;
  const picked = ownTruck || (veh ?? "");
  const usual = start?.staffId && s.staff.some((x) => x.id === start.staffId) ? start.staffId : onlyDriver(s.staff, picked);
  const staffId = !labels ? "" : crew ?? (wage ? usual : "");
  const theirs = wage ? s.staff.find((x) => x.id === staffId)?.vehicleId ?? "" : "";
  const vehicleId = !labels ? "" : ownTruck || (veh ?? (askTruck && s.vehicles.some((v) => v.id === theirs) ? theirs : ""));
  const people = [...s.staff].filter((x) => (wage ? true : vehicleId !== "" && x.vehicleId === vehicleId)).sort((a, b) => Number(b.vehicleId === vehicleId) - Number(a.vehicleId === vehicleId));
  const askStaff = labels && people.length > 0;
  /** A truck's EMI is the same every month: it is filled in, and can be changed. */
  const fillEmi = (cat: string, truck: string) => { const emi = s.vehicles.find((v) => v.id === truck)?.emiAmount.replace(/,/g, "").trim() ?? ""; if (isEmi(categoryName(cat)) && Number(emi) > 0 && (amount.trim() === "" || amount === filled.current)) { setAmount(emi); filled.current = emi; } };
  const byQty = (q: string, r: string) => { setQty(q); setRate(r); const a = Number(q.replace(/,/g, "")); const b = Number(r.replace(/,/g, "")); if (a > 0 && b > 0) setAmount(String(Math.round(a * b * 100) / 100)); };
  const change = (work: () => void) => { work(); setMsg(null); };

  async function save() {
    const draft = { kind, amountPaise: rupeesToPaise(amount), accountId: account, partyId: chosen?.id ?? (isNew ? "new" : ""), category };
    const problem = entryProblem(draft, inBusiness, chosen ? dueOf(chosen) : 0);
    if (problem) {
      const text = problem === "person" && same.length > 1 ? w("pSame") : problem === "tooMuch" ? `${w("pTooMuch")} ${chosen?.name}: ${formatRupees(chosen ? Math.max(0, dueOf(chosen)) : 0)}` : w(({ amount: "pAmount", account: "pAccount", person: "pPerson" } as const)[problem]);
      setMsg({ ok: false, text }); return;
    }
    if (!person && category === TYPED && !typedKind.trim()) { setMsg({ ok: false, text: w("pKind") }); return; }
    setBusy(true); setMsg(null);
    try {
      if (!person && category === TYPED) {
        if (typedKind.includes("/")) { setMsg({ ok: false, text: w("pKind") }); return; }
        const made = await s.addCategory(typedKind, packFor, flow);
        if (!made) { setMsg({ ok: false, text: w("failed") }); return; }
        draft.category = made; setCategory(made); setTypedKind("");
      }
      if (draft.accountId.startsWith("drv:")) {
        const pocket = await s.pocket(draft.accountId.slice(4));
        if (!pocket) { setMsg({ ok: false, text: w("failed") }); return; }
        draft.accountId = pocket; setAccountId(pocket);
      }
      let to = draft.partyId;
      if (to === "new") {
        const made = await s.addPerson(who.trim(), phone.trim(), toUs || !business ? "customer" : "supplier");
        if (!made) { setMsg({ ok: false, text: w("failed") }); return; }
        to = made; setPartyId(made);
      }
      if (!id.current) id.current = crypto.randomUUID();
      const ok = await s.send(entryEvent({ ...draft, partyId: to }, { id: id.current, business: inBusiness, tags: home ? [] : [...(tagsFor(s.profile) ?? []), ...(start?.tags ?? []), ...(askTruck && vehicleId ? (kind === "expense" ? s.costTags(vehicleId) : [`veh:${vehicleId}`]) : []), ...staffTags(staffId, categoryName(draft.category))].filter((t, i, all) => all.indexOf(t) === i), note: byRate ? qtyNote(qty, unitNow, rate, note) : note, day: date, today: s.today, now: new Date().toISOString() }));
      if (!ok) { setMsg({ ok: false, text: w("failed") }); return; }
      const savedId = id.current; id.current = "";
      setAmount(""); setNote(""); setQty(""); setRate(""); setUnit(""); setAskQty(false); setCategory(""); setVeh(null); setCrew(null); filled.current = ""; setWho(""); setPartyId(""); setPhone(""); setHome(false); setDate(s.today);
      const lost = files.length > 0 ? await s.attach(savedId, files).catch(() => "x") : null; setFiles([]);
      setMsg(lost ? { ok: false, text: w("photoFail") } : { ok: true, text: w("saved") });
      s.onDone();
    } catch { setMsg({ ok: false, text: w("offline") }); }
    finally { setBusy(false); }
  }

  const chip = (on: boolean) => `min-h-11 rounded-xl border px-3 text-sm ${on ? "border-primary bg-primary/10 font-medium text-foreground" : "border-hairline-strong text-muted hover:text-foreground"}`;
  return (
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (!busy) void save(); }}>
      {start?.about ? <p className="text-sm text-muted">{start.about}</p> : null}
      <div className="grid grid-cols-2 gap-2">
        {KINDS.filter((k) => !start?.tags || k === "income" || k === "expense").map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} className={chip(kind === k)}
            onClick={() => change(() => { setKind(k); setCategory(""); if (k !== "income" && k !== "expense") setHome(false); setWho(""); setPartyId(""); })}>{w(KIND_WORD[k])}</button>
        ))}
      </div>
      <label className="grid gap-1.5 text-sm text-muted">{w("amount")}
        <span className="relative"><span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-lg text-muted">₹</span>
          <input value={amount} autoFocus={autoFocus} onChange={(e) => change(() => setAmount(e.target.value))} inputMode="decimal" autoComplete="off" placeholder="0" className={`${field} !h-14 !pl-8 !text-2xl font-semibold tabular-nums`} /></span>
      </label>
      {person ? (
        <div className="grid gap-2">
          <label className="grid gap-1.5 text-sm text-muted">{w("person")}
            <input value={who} onChange={(e) => change(() => { setWho(e.target.value); setPartyId(""); })} maxLength={80} autoComplete="off" className={field} />
          </label>
          {offers.length > 0 ? (
            <ul className="overflow-hidden rounded-xl border border-hairline-strong">
              {offers.map((p) => (
                <li key={p.id} className="border-b border-hairline last:border-0"><button type="button" onClick={() => change(() => { setWho(p.name); setPartyId(p.id); })} className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-white/5">
                  <span className="min-w-0 truncate">{p.name}{p.phone ? <span className="text-muted-dim"> {p.phone}</span> : null}</span>
                  {dueOf(p) > 0 ? <span className="shrink-0 tabular-nums text-muted">{formatRupees(dueOf(p))}</span> : null}
                </button></li>
              ))}
            </ul>
          ) : null}
          {chosen && dueOf(chosen) > 0 ? <p className="text-xs text-muted">{w(toUs ? "toGet" : "toGive")}: {formatRupees(dueOf(chosen))}</p> : null}
          {kind === "back" && inBusiness && who.trim() && (rupeesToPaise(amount) ?? 0) > (chosen ? Math.max(0, dueOf(chosen)) : 0) ? <p className="text-xs text-primary">{formatRupees((rupeesToPaise(amount) ?? 0) - (chosen ? Math.max(0, dueOf(chosen)) : 0))} {w("asAdvance")}</p> : null}
          {isNew ? <><p className="text-xs text-primary">{w("newName")}</p><input value={phone} onChange={(e) => setPhone(e.target.value)} aria-label={w("phone")} placeholder={w("phone")} inputMode="tel" maxLength={15} className={field} /></> : null}
          {(kind === "lent" || kind === "owed") && inBusiness ? <p className="text-xs text-muted">{w(kind === "lent" ? "creditHint" : "oweHint")}</p> : null}
        </div>
      ) : (
        <>
          {business && !start?.tags ? (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={!home} className={`${chip(!home)} truncate`} onClick={() => change(() => { setHome(false); setCategory(""); })}>{profileName(s.profile)}</button>
              <button type="button" aria-pressed={home} className={chip(home)} onClick={() => change(() => { setHome(true); setCategory(""); })}>{w("personal")}</button>
              {home ? <p className="col-span-2 text-xs text-muted">{w("homeHint")}</p> : null}
            </div>
          ) : null}
          {kind === "income" && inBusiness && s.vehicles.length > 0 && !start?.tags ? <p className="text-xs text-muted">{w("fromCustomer")}</p> : null}
          <CategoryField lang={s.lang} packId={packFor} kind={flow} value={category} typed={typedKind} onValue={(v) => change(() => { setCategory(v); fillEmi(v, vehicleId); })} onTyped={(v) => change(() => setTypedKind(v))} />
          {askTruck || askStaff ? (
            <div className="grid grid-cols-2 gap-2">
              {askTruck ? <label className={`grid min-w-0 content-start gap-1.5 text-sm text-muted ${askStaff ? "" : "col-span-2"}`}>{w(isEmi(named) ? "whichEmi" : "vehicle")}<select value={vehicleId} onChange={(e) => change(() => { setVeh(e.target.value); if (!wage) setCrew(null); fillEmi(category, e.target.value); })} className={field}><option value="">{w("none")}</option>{s.vehicles.map((v) => <option key={v.id} value={v.id}>{v.number}</option>)}</select></label> : null}
              {askStaff ? <label className={`grid min-w-0 content-start gap-1.5 text-sm text-muted ${askTruck ? "" : "col-span-2"}`}>{w(wage ? "whosePay" : "throughDriver")}<select value={staffId} onChange={(e) => change(() => setCrew(e.target.value))} className={field}><option value="">{w("none")}</option>{people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label> : null}
              {askTruck && !vehicleId && /^(Vehicle|Trips) \//.test(named) ? <p className="col-span-2 text-xs text-warning">{w("pickTruck")}</p> : null}
              {wage && !staffId ? <p className="col-span-2 text-xs text-warning">{w("pickStaff")}</p> : null}
            </div>
          ) : null}
          {wage && s.staff.length === 0 ? <p className="text-xs text-muted">{w("noStaffYet")}</p> : null}
          {byRate ? (
            <div className="grid grid-cols-3 gap-2">
              <label className="grid min-w-0 gap-1.5 text-sm text-muted">{w("qty")}<input value={qty} onChange={(e) => change(() => byQty(e.target.value, rate))} inputMode="decimal" className={field} /></label>
              <label className="grid min-w-0 gap-1.5 text-sm text-muted">{w("unit")}<select value={unitNow} onChange={(e) => setUnit(e.target.value)} className={field}>{[...new Set(["L", "ton", "kg", "quintal", "cft", "brass", "nos", "bag", unitNow])].map((u) => <option key={u}>{u}</option>)}</select></label>
              <label className="grid min-w-0 gap-1.5 text-sm text-muted">{w("rate")}<input value={rate} onChange={(e) => change(() => byQty(qty, e.target.value))} inputMode="decimal" className={field} /></label>
            </div>
          ) : kind === "expense" && !wage && !isEmi(named) ? <button type="button" onClick={() => setAskQty(true)} className="min-h-9 w-fit text-sm text-primary">{w("addQty")}</button> : null}
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        {wantsAccount ? (
          <label className="grid min-w-0 gap-1.5 text-sm text-muted">{w("account")}
            <select value={account} onChange={(e) => change(() => setAccountId(e.target.value))} className={field}>
              <option value="">{w("chooseAccount")}</option><AccountOptions lang={s.lang} accounts={inBusiness ? s.accounts : own} drivers={drivers} />
            </select>
          </label>
        ) : null}
        <label className={`grid min-w-0 gap-1.5 text-sm text-muted ${wantsAccount ? "" : "col-span-2"}`}>{w("date")}
          <input type="date" value={date} max={s.today} required onChange={(e) => change(() => setDate(e.target.value))} className={field} />
        </label>
      </div>
      <input value={note} onChange={(e) => change(() => setNote(e.target.value))} aria-label={w("note")} placeholder={w("note")} maxLength={200} className={field} />
      <PhotoPick files={files} onFiles={setFiles} label={w("addPhoto")} />
      {msg ? <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-400" : "text-red-400"}`}>{msg.text}</p> : null}
      <button type="submit" disabled={busy} className="min-h-12 rounded-xl bg-primary px-4 font-medium text-black hover:bg-primary-soft disabled:opacity-60">{busy ? w("saving") : w("save")}</button>
    </form>
  );
}

/** The same form over any page. The browser's own dialog keeps the keyboard inside and closes on Escape. */
export function EntryDialog({ source, start, onClose }: { source: EntrySource; start: EntryStart; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  const title = word(source.lang, "newEntry");
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} aria-label={title}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border border-hairline-strong bg-surface p-0 text-foreground backdrop:bg-black/65 sm:m-auto sm:max-w-md sm:rounded-2xl">
      <div className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-medium">{title}</h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label={word(source.lang, "close")} className="-mr-2 grid size-11 place-items-center rounded-xl text-muted hover:bg-white/5"><X aria-hidden="true" className="size-5" /></button>
        </div>
        <EntryForm source={source} start={start} autoFocus />
      </div>
    </dialog>
  );
}
