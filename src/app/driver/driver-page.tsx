"use client";

/**
 * The driver's own page on the web (S148). His owner's WhatsApp link opens
 * it with the code filled in; he presses Connect and is in, with no app and
 * no email. It is the phone app's driver page (S145) in a browser: what is
 * with him, a button for each thing he spends on, and what the owner said.
 * Nothing he writes enters the owner's books until the owner says "right".
 *
 * Unlike the app, it needs a network: an entry that did not go stays on the
 * form, with its own id, so pressing again never writes it twice.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { appUrl, CAME_KINDS, codeFrom, driverInput, hasKm, litres, SPENT_KINDS, spaced, withHim, type DriverEntry, type DriverForm, type DriverKind, type DriverLink, type LinkBook, type Settlement } from "@/lib/app/driverLinks";
import { DRIVER_WORDS, type DriverWords } from "@/lib/app/driverWords";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { dayWord, langFrom, type Lang } from "@/lib/app/words";
import { button, primary } from "../app/details";
import { field } from "../app/entry";
import { Panel } from "../app/home";
import { PhotoPick, shrink } from "../app/photos";
import { chipOf, rs, say } from "../app/work";

const LANG = "aqvik.lang"; const ONLY = "aqvik.driver-only";
const keep = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ } };
const kept = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const todayHere = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const worth = (e: Pick<DriverEntry, "amountPaise" | "qty">) => (e.amountPaise > 0 ? formatRupees(e.amountPaise) : e.qty || "-");

interface Reply<T> { status: number; data: T | null; text: string }
async function call<T>(path: string, method = "GET", body?: unknown): Promise<Reply<T>> {
  const res = await fetch(`/api/app/proxy/${path}`, { method, cache: "no-store", ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
  const text = await res.text(); let data: T | null = null; try { data = JSON.parse(text) as T; } catch { /* no body */ }
  return { status: res.status, data, text };
}
const refusal = (w: DriverWords, failed: string, r: Reply<unknown>) => (r.status === 409 ? (/closed/.test(r.text) ? w.tripClosed : /still to be answered/.test(r.text) ? w.waitingFirst : w.changed) : r.status === 404 ? w.ended : r.status === 413 ? w.photoBig : failed);

export function DriverPage() {
  const [lang, setLangState] = useState<Lang>("hn"); const [ready, setReady] = useState(false);
  const [links, setLinks] = useState<DriverLink[] | null>(null); const [signedIn, setSignedIn] = useState(false); const [picked, setPicked] = useState(""); const [book, setBook] = useState<LinkBook | null>(null);
  const [code, setCode] = useState(""); const [joining, setJoining] = useState(false); const [only, setOnly] = useState(false); const [app, setApp] = useState<"" | "ask" | "none">("");
  const [form, setForm] = useState<{ kind: DriverKind; entry: DriverEntry | null } | null>(null); const [msg, setMsg] = useState(""); const [ok, setOk] = useState(""); const [off, setOff] = useState(false);
  const w = DRIVER_WORDS[lang]; const t = say(lang); const at = useRef("");
  const setLang = (l: Lang) => { setLangState(l); keep(LANG, l); };

  const load = useCallback(async (id?: string) => {
    try {
      const list = await call<DriverLink[]>("driver-links/driving");
      if (list.status === 401) { setSignedIn(false); setLinks([]); setBook(null); setOff(false); return; }
      if (list.status >= 300 || !Array.isArray(list.data)) { setOff(true); return; }
      setSignedIn(true); setLinks(list.data);
      const now = list.data.find((l) => l.id === (id || at.current))?.id ?? list.data[0]?.id ?? ""; at.current = now; setPicked(now);
      if (!now) { setBook(null); setOff(false); return; }
      const one = await call<LinkBook>(`driver-links/${now}`);
      if (at.current !== now) return;
      if (one.status < 300 && one.data) { setBook(one.data); setOff(false); } else setOff(true);
    } catch { setOff(true); }
  }, []);
  useEffect(() => {
    const l = kept(LANG); if (l) setLangState(langFrom(l)); setOnly(kept(ONLY) === "1");
    /* The code comes after the #; taken out of the address at once, so it does not stay in the browser's history. */
    const sent = codeFrom(window.location.hash); if (sent.length === 10) { setCode(sent); setJoining(true); }
    if (/Android/i.test(navigator.userAgent)) setApp(new URLSearchParams(window.location.search).get("app") === "no" ? "none" : "ask");
    if (window.location.hash || window.location.search) window.history.replaceState(null, "", window.location.pathname);
    void load().finally(() => setReady(true));
    const timer = setInterval(() => { if (document.visibilityState === "visible") void load(); }, 30_000); return () => clearInterval(timer);
  }, [load]);

  const failed = t("It did not go. Check the internet and press again.", "Nahi gaya. Internet dekh kar phir dabao.", "नहीं गया। इंटरनेट देखकर फिर दबाएँ।");
  const link = links?.find((l) => l.id === picked) ?? null; const mine = book && book.link.id === picked ? book : null;
  const said = (good: string) => { setMsg(""); setOk(good); };
  async function leave(how: "link" | "out" | "delete") {
    const text = how === "link" ? w.leaveBody : how === "out" ? w.outBody : w.deleteBody;
    if (!window.confirm(text)) return;
    try {
      if (how === "link") { const r = await call(`driver-links/${picked}`, "DELETE"); if (r.status >= 300 && r.status !== 404) { setMsg(failed); return; } at.current = ""; await load(); return; }
      if (how === "delete") { const r = await call("driver-links/account", "DELETE"); if (r.status >= 300) { setMsg(failed); return; } }
      const out = await fetch("/api/app/logout", { method: "POST" }); if (!out.ok) { setMsg(failed); return; }
      keep(ONLY, null); setOnly(false); at.current = ""; setLinks([]); setBook(null); setSignedIn(false); setPicked("");
    } catch { setMsg(failed); }
  }

  const have = mine ? withHim(mine) : null;
  const fix = (mine?.entries ?? []).filter((e) => e.status === "wrong"); const asked = (mine?.settlements ?? []).filter((s) => s.status === "proposed");
  const written = (mine?.entries ?? []).filter((e) => e.status === "sent" || e.status === "confirmed").sort((a, b) => b.day.localeCompare(a.day) || b.updatedAt.localeCompare(a.updatedAt));
  const route = (id: string) => { const x = mine?.share.trips.find((y) => y.id === id); return x ? `${x.from} → ${x.to}` : ""; };
  const facts = (e: DriverEntry) => [dayWord(lang, e.day), e.party, [e.item, e.qty].filter(Boolean).join(" "), route(e.tripId), e.ml ? `${litres(e.ml)} L` : "", e.km ? `${e.km.toLocaleString("en-IN")} km` : "", e.note].filter(Boolean).join(" · ");
  const open = (kind: DriverKind, entry: DriverEntry | null = null) => { setMsg(""); setOk(""); setForm({ kind, entry }); window.scrollTo(0, 0); };
  const big = (kind: DriverKind) => <button key={kind} type="button" onClick={() => open(kind)} className="min-h-14 rounded-xl border border-hairline-strong bg-surface px-2 py-3 text-sm font-medium hover:bg-white/5">{w.kind[kind]}</button>;
  const showJoin = joining || (links !== null && links.length === 0);

  return (
    <div className="mx-auto grid w-full max-w-lg gap-4 px-4 py-6 [overflow-wrap:anywhere]" lang={lang === "hi" ? "hi" : "en"}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 text-xl font-semibold">{form ? w.kind[form.kind] : !showJoin && link ? w.hello(link.ownerLabel || w.owner) : w.joinTitle}</h1>
        <span className="flex gap-1">{([["en", "English"], ["hn", "Hinglish"], ["hi", "हिंदी"]] as const).map(([l, name]) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={`min-h-10 rounded-lg px-2.5 text-xs ${lang === l ? "bg-white/10 text-foreground" : "text-muted"}`}>{name}</button>)}</span>
      </header>
      {off ? <button type="button" onClick={() => void load()} className="rounded-xl bg-warning/10 px-3 py-2.5 text-left text-sm">{t("No connection just now. Press to try again.", "Abhi connection nahi hai. Phir se dekhne ke liye dabao.", "अभी कनेक्शन नहीं है। फिर से देखने के लिए दबाएँ।")}</button> : null}
      {msg ? <p role="alert" className="text-sm text-red-400">{msg}</p> : ok ? <p role="status" className="text-sm text-emerald-400">{ok}</p> : null}

      {!ready ? <p className="text-sm text-muted">{t("Opening...", "Khul raha hai...", "खुल रहा है...")}</p>
        : showJoin ? <Join w={w} lang={lang} code={code} setCode={setCode} signedIn={signedIn} failed={failed} app={app}
          onBack={links && links.length > 0 ? () => { setJoining(false); setCode(""); } : null}
          onJoined={async (made) => { if (made) { keep(ONLY, "1"); setOnly(true); } setCode(""); setJoining(false); at.current = ""; await load(); }} />
        : form && mine ? <EntryForm key={form.entry?.id ?? form.kind} w={w} lang={lang} kind={form.kind} old={form.entry} book={mine} failed={failed} onClose={() => setForm(null)}
          onDone={async (good) => { setForm(null); said(good); await load(); }} />
        : <>
          {links && links.length > 1 ? <div className="flex flex-wrap gap-2">{links.map((l) => <button key={l.id} type="button" onClick={() => void load(l.id)} className={chipOf(l.id === picked)}>{l.ownerLabel || w.owner}</button>)}</div> : null}
          {have ? <Panel><p className="text-sm text-muted">{have.nowPaise < 0 ? w.toGet : w.have}</p><p className="mt-1 text-3xl font-semibold tabular-nums" data-testid="have">{formatRupees(Math.abs(have.nowPaise))}</p>
            <p className="mt-1 text-xs text-muted">{have.unchecked > 0 ? w.unchecked(have.unchecked) : (mine?.entries.length ?? 0) > 0 ? w.allChecked : ""}</p></Panel> : null}
          {asked.map((s) => <AskTrip key={`${s.tripId}-${s.rev}`} s={s} w={w} onAnswer={async (yes, reason) => {
            try { const r = await call(`driver-links/${picked}/settlements/${s.tripId}/answer`, "POST", { rev: s.rev, ok: yes, reason }); if (r.status < 300) said(w.said); else { setOk(""); setMsg(refusal(w, failed, r)); } } catch { setOk(""); setMsg(failed); }
            await load();
          }} />)}
          {fix.length > 0 ? <Panel title={w.fix(fix.length)}><ul>{fix.map((e) => <li key={e.id}><Row onClick={() => open(e.kind, e)} title={w.kind[e.kind]} sub={facts(e)} warn={w.ownerSaid(e.reason)} right={worth(e)} state={w.stNo} /></li>)}</ul></Panel> : null}
          {mine ? <>
            <Panel title={w.spentHead}><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{SPENT_KINDS.map(big)}</div></Panel>
            <Panel title={w.moneyHead}><div className="grid grid-cols-3 gap-2">{[...CAME_KINDS, "returned" as const].map(big)}</div></Panel>
            <Panel title={w.goodsHead}><p className="mb-3 text-sm text-muted">{w.goodsSub}</p><div className="grid">{big("udhaar")}</div></Panel>
            <Panel title={w.written}>{written.length === 0 ? <p className="text-sm text-muted">{w.empty}</p> : <ul>{written.slice(0, 60).map((e) => <li key={e.id}><Row onClick={e.status === "sent" ? () => open(e.kind, e) : undefined} title={w.kind[e.kind]} sub={facts(e)} right={worth(e)} state={e.status === "sent" ? w.stSent : w.stOk} good={e.status === "confirmed"} /></li>)}</ul>}</Panel>
            {(mine.settlements ?? []).filter((s) => s.status === "agreed").slice(0, 5).map((s) => <p key={s.tripId} className="text-sm text-emerald-400">{w.tripAgreed(s.tripNumber)}</p>)}
          </> : null}
          <details className="rounded-2xl border border-hairline p-4"><summary className="cursor-pointer text-sm text-muted">{t("More", "Aur", "और")}</summary>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => { setCode(""); setJoining(true); }}>{w.joinTitle}</button>
              {link ? <button type="button" className={button} onClick={() => void leave("link")}>{w.leave}</button> : null}
              {only ? <><button type="button" className={button} onClick={() => void leave("out")}>{t("Sign out", "Sign out", "साइन आउट")}</button><button type="button" className={button} onClick={() => void leave("delete")}>{w.delete}</button></>
                : <Link href="/app" className={button}>{t("Open my AQVIK", "Mera AQVIK kholo", "मेरा AQVIK खोलें")}</Link>}
            </div>
          </details>
        </>}
    </div>
  );
}

function Row({ title, sub, warn, right, state, good = false, onClick }: { title: string; sub: string; warn?: string; right: string; state: string; good?: boolean; onClick?: () => void }) {
  const inside = <><span className="min-w-0 flex-1 text-left">{title}<span className="block text-xs text-muted">{sub}</span>{warn ? <span className="block text-xs text-warning">{warn}</span> : null}</span><span className="shrink-0 text-right tabular-nums">{right}<span className={`block text-xs ${good ? "text-emerald-400" : "text-warning"}`}>{state}</span></span></>;
  const cls = "flex w-full items-start justify-between gap-3 border-t border-hairline py-3 text-sm";
  return onClick ? <button type="button" onClick={onClick} className={`${cls} hover:bg-white/5`}>{inside}</button> : <div className={cls}>{inside}</div>;
}

function Join({ w, lang, code, setCode, signedIn, failed, app, onJoined, onBack }: { app: "" | "ask" | "none"; w: DriverWords; lang: Lang; code: string; setCode: (c: string) => void; signedIn: boolean; failed: string; onJoined: (made: boolean) => Promise<void>; onBack: (() => void) | null }) {
  const t = say(lang); const [agreed, setAgreed] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function join(e: React.FormEvent) {
    e.preventDefault(); if (busy || code.length !== 10) return; setBusy(true); setError("");
    try {
      const res = await fetch("/api/app/driver-join", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, agreed }) });
      const body = (await res.json().catch(() => null)) as { made?: boolean; why?: string } | null;
      if (res.ok) { await onJoined(body?.made === true); return; }
      setError(body?.why === "own" ? w.ownCode : body?.why === "code" ? w.badCode : body?.why === "many" ? t("Too many tries. Wait a minute.", "Bahut baar try hua. Ek minute ruko.", "बहुत बार कोशिश हुई। एक मिनट रुकें।") : body?.why === "agree" ? t("Tick that you agree first.", "Pehle sehmati par tick karo.", "पहले सहमति पर टिक करें।") : failed);
    } catch { setError(failed); } finally { setBusy(false); }
  }
  return (
    <>
    {app === "ask" && code.length === 10 ? <Panel title={t("Do you have the AQVIK app on this phone?", "Is phone me AQVIK app hai?", "इस फ़ोन में AQVIK ऐप है?")}>
      <a href={appUrl(code, window.location.origin)} className={`${primary} w-full`}>{t("Open in the app", "App me kholo", "ऐप में खोलें")}</a>
      <p className="mt-3 text-xs text-muted">{t("The app also works without internet on the road. No app? Connect below, right here.", "App raste me bina internet ke bhi chalta hai. App nahi hai? Neeche yahin se judo.", "ऐप रास्ते में बिना इंटरनेट के भी चलता है। ऐप नहीं है? नीचे यहीं से जुड़ें।")}</p>
    </Panel> : app === "none" ? <p role="status" className="rounded-xl bg-warning/10 px-3 py-2.5 text-sm">{t("The app did not open: it is not on this phone, or it is an old one. Connect here instead.", "App nahi khula: phone me app nahi hai ya purana hai. Yahin se jud jao.", "ऐप नहीं खुला: फ़ोन में ऐप नहीं है या पुराना है। यहीं से जुड़ जाएँ।")}</p> : null}
    <Panel><form onSubmit={join} className="grid gap-4">
      <p className="text-sm">{w.joinHelp}</p>
      <Field label={w.code}><input className={`${field} !h-14 !text-2xl tracking-widest tabular-nums`} inputMode="numeric" autoComplete="one-time-code" maxLength={11} placeholder="00000 00000" value={spaced(code)} onChange={(e) => setCode(codeFrom(e.target.value))} /></Field>
      <p className="text-xs text-muted">{w.joinSees}</p>
      {signedIn ? <p className="text-xs text-muted">{t("You are signed in here, so the code joins this account.", "Aap yahan sign in ho, isliye code isi account se judega.", "आप यहाँ साइन इन हैं, इसलिए कोड इसी अकाउंट से जुड़ेगा।")}</p>
        : <label className="flex min-h-11 items-start gap-3 text-sm"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-5 shrink-0" /><span>{t("I am 18 or older and I agree to the", "Main 18 saal ya usse bada hu aur mujhe manzoor hai:", "मैं 18 साल या उससे बड़ा हूँ और मुझे मंज़ूर है:")} <Link href="/terms" target="_blank" className="underline">{t("Terms", "Terms", "शर्तें")}</Link>, <Link href="/privacy" target="_blank" className="underline">{t("Privacy Policy", "Privacy Policy", "प्राइवेसी पॉलिसी")}</Link></span></label>}
      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
      <button type="submit" disabled={busy || code.length !== 10 || (!signedIn && !agreed)} className={primary}>{busy ? "..." : w.joinGo}</button>
      {onBack ? <button type="button" onClick={onBack} className={button}>{t("Back", "Wapas", "वापस")}</button> : null}
    </form></Panel>
    </>
  );
}

const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="grid gap-1.5 text-sm"><span className="text-muted">{label}</span>{children}</label>;

function EntryForm({ w, lang, kind, old, book, failed, onClose, onDone }: { w: DriverWords; lang: Lang; kind: DriverKind; old: DriverEntry | null; book: LinkBook; failed: string; onClose: () => void; onDone: (good: string) => Promise<void> }) {
  const t = say(lang); const id = useRef(old?.id ?? ""); const shut = new Set(book.settlements.filter((s) => s.status === "agreed").map((s) => s.tripId));
  const [f, setF] = useState<DriverForm>(() => ({ amount: old && old.amountPaise > 0 ? (old.amountPaise % 100 === 0 ? String(old.amountPaise / 100) : (old.amountPaise / 100).toFixed(2)) : "", litre: old?.ml ? litres(old.ml) : "", km: old?.km ? String(old.km) : "", party: old?.party ?? "", item: old?.item ?? "", qty: old?.qty ?? "", note: old?.note ?? "", day: old?.day ?? todayHere(), tripId: old ? old.tripId : book.share.trips.find((x) => x.open && !shut.has(x.id))?.id ?? "" }));
  const [photos, setPhotos] = useState<File[]>([]); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const trips = book.share.trips.filter((x) => x.id === f.tripId || !shut.has(x.id)).slice(0, 8); const goods = kind === "udhaar"; const paise = rupeesToPaise(f.amount);
  const set = (k: keyof DriverForm) => (e: React.ChangeEvent<HTMLInputElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const text = (k: keyof DriverForm, label: string, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => <Field label={label}><input className={field} value={f[k]} onChange={set(k)} {...more} /></Field>;
  const path = () => `driver-links/${book.link.id}/entries/${id.current}`;
  async function send(work: () => Promise<Reply<unknown>>, good: string) {
    if (busy) return; setBusy(true); setError("");
    try { const r = await work(); if (r.status < 300) { await onDone(good); return; } setError(refusal(w, failed, r)); } catch { setError(failed); } setBusy(false);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); const got = driverInput(kind, f, paise, trips.length > 0);
    if (typeof got === "string") { setError(got === "party" ? w.needParty : got === "qty" ? w.needQty : got === "trip" ? w.needTrip : got === "note" ? w.needNote : got === "amount" ? t("Write the amount.", "Rakam likho.", "रक़म लिखें।") : t("Check the litres and the km.", "Litre aur km dekho.", "लीटर और किमी देखें।")); return; }
    if (!id.current) id.current = crypto.randomUUID();
    await send(async () => {
      let photo: string | null = null; const file = photos[photos.length - 1];
      if (file) { photo = await shrink(file); if (!photo) return { status: 413, data: null, text: "" }; }
      return call(path(), "PUT", { ...got, ...(photo ? { photo } : {}) });
    }, t("Sent to your owner.", "Malik ko bhej diya.", "मालिक को भेज दिया।"));
  }
  return (
    <form onSubmit={save} className="grid gap-4">
      {old?.status === "wrong" ? <p className="rounded-xl bg-red-400/10 px-3 py-2.5 text-sm">{w.ownerSaid(old.reason)}</p> : null}
      <Panel><div className="grid gap-4">
        {kind === "advance" ? <p className="text-xs text-muted">{w.advHelp}</p> : null}
        {goods ? <>{text("party", w.party, { maxLength: 80 })}{text("item", w.item, { maxLength: 60 })}{text("qty", w.qty, { maxLength: 24, placeholder: w.qtyHint })}</> : null}
        {text("amount", goods ? w.worth : w.howMuch, { inputMode: "decimal", autoFocus: !goods, maxLength: 14 })}
        {kind === "freight" ? text("party", w.paidBy, { maxLength: 80 }) : null}
        {kind === "diesel" ? text("litre", w.litres, { inputMode: "decimal", maxLength: 10 }) : null}
        {hasKm(kind) ? text("km", w.km, { inputMode: "numeric", maxLength: 9 }) : null}
        {trips.length > 0 ? <div className="grid gap-1.5 text-sm"><span className="text-muted">{w.whichTrip}</span><span className="flex flex-wrap gap-2">{trips.map((x) => <button key={x.id} type="button" aria-pressed={f.tripId === x.id} onClick={() => setF((v) => ({ ...v, tripId: x.id }))} className={`${chipOf(f.tripId === x.id)} !whitespace-normal py-2 text-left`}>{x.from} → {x.to}</button>)}{kind === "freight" ? null : <button type="button" aria-pressed={f.tripId === ""} onClick={() => setF((v) => ({ ...v, tripId: "" }))} className={chipOf(f.tripId === "")}>{w.noTrip}</button>}</span></div> : null}
        {text("day", t("Date", "Tarikh", "तारीख़"), { type: "date", max: todayHere(), required: true })}
        {text("note", w.note, { maxLength: 200 })}
        <div className="grid gap-1.5 text-sm"><span className="text-muted">{goods ? w.slip : w.bill}</span><PhotoPick files={photos} onFiles={(x) => setPhotos(x.slice(-1))} label={goods ? w.slip : w.bill} />{old?.hasPhoto && photos.length === 0 ? <span className="text-xs text-muted">{w.oldBill}</span> : null}</div>
      </div></Panel>
      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
      <button type="submit" disabled={busy} className={primary}>{busy ? "..." : `${w.send}${paise ? ` · ${formatRupees(paise)}` : ""}`}</button>
      {old ? <button type="button" disabled={busy} className={button} onClick={() => void send(() => call(path(), "DELETE"), t("Taken back.", "Wapas le liya.", "वापस ले लिया।"))}>{w.takeBack}</button> : null}
      <button type="button" disabled={busy} className={button} onClick={onClose}>{t("Back", "Wapas", "वापस")}</button>
    </form>
  );
}

/** A finished trip's account as the owner sent it: he says yes, or what is not right. */
function AskTrip({ s, w, onAnswer }: { s: Settlement; w: DriverWords; onAnswer: (ok: boolean, reason: string) => Promise<void> }) {
  const [saying, setSaying] = useState(false); const [why, setWhy] = useState(""); const [busy, setBusy] = useState(false); const f = s.figures;
  const go = (ok: boolean) => { if (busy) return; setBusy(true); void onAnswer(ok, why.trim()).finally(() => setBusy(false)); };
  const lines = ([[w.figBefore, f.beforePaise], [w.figGiven, f.givenPaise], [w.figFreight, f.freightPaise], [w.figSpent, -f.spentPaise], [w.figKept, -f.keptPaise], [w.figReturned, -f.returnedPaise], [w.figOther, f.otherPaise]] as Array<[string, number]>).filter(([, p]) => p !== 0);
  return (
    <Panel title={w.tripAsk(s.tripNumber)}>
      {s.route ? <p className="mb-2 text-xs text-muted">{s.route}</p> : null}
      <dl className="text-sm">{lines.map(([l, p]) => <div key={l} className="flex justify-between gap-3 py-1"><dt className="text-muted">{l}</dt><dd className="tabular-nums">{p > 0 ? "+" : ""}{rs(p)}</dd></div>)}
        <div className="mt-1 flex justify-between gap-3 border-t border-hairline pt-2 font-medium"><dt>{f.nowPaise < 0 ? w.toGet : w.have}</dt><dd className="tabular-nums">{formatRupees(Math.abs(f.nowPaise))}</dd></div></dl>
      {saying ? <div className="mt-3"><Field label={w.why}><input className={field} value={why} maxLength={200} onChange={(e) => setWhy(e.target.value)} /></Field></div> : null}
      <div className="mt-3 flex flex-wrap gap-2">{saying ? <button type="button" disabled={busy} className={primary} onClick={() => go(false)}>{w.send}</button> : <button type="button" disabled={busy} className={primary} onClick={() => go(true)}>{w.right}</button>}
        <button type="button" disabled={busy} className={button} onClick={() => setSaying((v) => !v)}>{saying ? "×" : w.wrong}</button></div>
    </Panel>
  );
}
