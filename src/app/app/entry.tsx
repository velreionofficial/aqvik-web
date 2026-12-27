"use client";

/**
 * Writing an entry on the website (S109): four buttons, the amount, what it
 * was for or whose udhaar it is. The rules are the app's (lib/app/overview).
 */
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

import { categoriesFor, categoryId, categoryLabel } from "@/lib/app/categories";
import { entryEvent, entryProblem, needsAccount, type EntryKind, type EntryEvent, type OParty } from "@/lib/app/overview";
import { formatRupees, isBusiness, profileName, rupeesToPaise, tagsFor, type Profile } from "@/lib/app/profiles";
import { word, type Lang, type WordKey } from "@/lib/app/words";

export interface EntrySource {
  lang: Lang; profile: Profile; accounts: ReadonlyArray<{ id: string; name: string }>; parties: readonly OParty[]; today: string;
  /** Sends one entry; false when it was refused. Throws when there is no connection. */
  send: (event: EntryEvent) => Promise<boolean>;
  /** Adds a person to this profile and gives their id, null when refused. */
  addPerson: (name: string, phone: string, kind?: "customer" | "supplier" | "person") => Promise<string | null>;
  onDone: () => void;
}
/** `tags` go on the entry (its vehicle or trip) and `about` says whose it is. */
export interface EntryStart { kind: EntryKind; partyId?: string; tags?: string[]; about?: string; amount?: string; category?: string }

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
  const [accountId, setAccountId] = useState("");
  const [category, setCategory] = useState(start?.category ?? "");
  const [who, setWho] = useState(from?.name ?? "");
  const [partyId, setPartyId] = useState(from?.id ?? "");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState(s.today);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // Kept until the entry is saved: pressing Save again after a lost answer sends the same entry, not a second one.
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
  const account = accountId || (s.accounts.length === 1 ? s.accounts[0]?.id ?? "" : "");

  const typed = who.trim().toLowerCase();
  const same = parties.filter((p) => p.name.trim().toLowerCase() === typed);
  const chosen = parties.find((p) => p.id === partyId) ?? (same.length === 1 ? same[0] : undefined);
  const pool = kind === "back" || kind === "paid" ? parties.filter((p) => dueOf(p) > 0) : parties;
  const offers = chosen ? [] : pool.filter((p) => typed === "" ? dueOf(p) > 0 : p.name.toLowerCase().includes(typed) || (p.phone ?? "").includes(typed)).slice(0, 5);
  const isNew = (kind === "lent" || kind === "owed") && !chosen && same.length === 0 && who.trim().length >= 2;
  const names = categoriesFor(home ? "salaried" : s.profile.packId, kind === "income" ? "income" : "expense");
  const change = (work: () => void) => { work(); setMsg(null); };

  async function save() {
    const draft = { kind, amountPaise: rupeesToPaise(amount), accountId: account, partyId: chosen?.id ?? (isNew ? "new" : ""), category };
    const problem = entryProblem(draft, inBusiness, chosen ? dueOf(chosen) : 0);
    if (problem) {
      const text = problem === "person" && same.length > 1 ? w("pSame") : problem === "tooMuch" ? `${w("pTooMuch")} ${chosen?.name}: ${formatRupees(chosen ? Math.max(0, dueOf(chosen)) : 0)}` : w(({ amount: "pAmount", account: "pAccount", person: "pPerson" } as const)[problem]);
      setMsg({ ok: false, text }); return;
    }
    setBusy(true); setMsg(null);
    try {
      let to = draft.partyId;
      if (to === "new") {
        const made = await s.addPerson(who.trim(), phone.trim(), toUs || !business ? "customer" : "supplier");
        if (!made) { setMsg({ ok: false, text: w("failed") }); return; }
        to = made; setPartyId(made);
      }
      if (!id.current) id.current = crypto.randomUUID();
      const ok = await s.send(entryEvent({ ...draft, partyId: to }, { id: id.current, business: inBusiness, tags: home ? [] : [...(tagsFor(s.profile) ?? []), ...(start?.tags ?? [])], note, day: date, today: s.today, now: new Date().toISOString() }));
      if (!ok) { setMsg({ ok: false, text: w("failed") }); return; }
      id.current = "";
      setAmount(""); setNote(""); setCategory(""); setWho(""); setPartyId(""); setPhone(""); setHome(false); setDate(s.today);
      setMsg({ ok: true, text: w("saved") });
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
          <label className="grid gap-1.5 text-sm text-muted">{w("forWhat")}
            <select value={category} onChange={(e) => change(() => setCategory(e.target.value))} className={field}>
              <option value="">{w("other")}</option>
              {names.filter((n) => !n.startsWith("Other ")).map((n) => <option key={n} value={categoryId(kind === "income" ? "income" : "expense", n)}>{categoryLabel(n, s.lang === "hi")}</option>)}
            </select>
          </label>
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        {wantsAccount ? (
          <label className="grid min-w-0 gap-1.5 text-sm text-muted">{w("account")}
            <select value={account} onChange={(e) => change(() => setAccountId(e.target.value))} className={field}>
              <option value="">{w("chooseAccount")}</option>{s.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
        ) : null}
        <label className={`grid min-w-0 gap-1.5 text-sm text-muted ${wantsAccount ? "" : "col-span-2"}`}>{w("date")}
          <input type="date" value={date} max={s.today} required onChange={(e) => change(() => setDate(e.target.value))} className={field} />
        </label>
      </div>
      <input value={note} onChange={(e) => change(() => setNote(e.target.value))} aria-label={w("note")} placeholder={w("note")} maxLength={200} className={field} />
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
