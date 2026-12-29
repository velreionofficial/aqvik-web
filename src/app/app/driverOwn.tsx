"use client";

/**
 * A driver's own entries (S146): he writes on his phone what he spent, got
 * and unloaded; here the owner makes his code, says each is right or not,
 * and sends him a finished trip's account. "Right" writes the books first
 * and then tells the server; "wrong" tells the server first. Both can be
 * pressed again after a lost line without anything being written twice.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";

import { categoryLabel, categoryName } from "@/lib/app/categories";
import { ofTrip, tripCash } from "@/lib/app/driverCash";
import { alreadyThere, asksAccount, changedSince, driverUrl, eventId, idsUpTo, isSpent, litres, plansFor, sameBusiness, shareOf, spaced, strayIds, tripsIn, type DriverEntry, type DriverKind, type DriverLink, type LinkBook } from "@/lib/app/driverLinks";
import { whatsappUrl } from "@/lib/app/overview";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { dayOf } from "@/lib/app/report";
import { dayWord, word } from "@/lib/app/words";
import { newItem, removeItem, timeOf, type WEntry } from "@/lib/app/writes";
import { button, primary } from "./details";
import { usePocket } from "./driver";
import { Open, Panel } from "./home";
import { ActionForm, Confirm, NEW, partyId, Sheet, small, useSay, useSheet, useWork, type Say, type StaffRow } from "./work";

const KIND: Record<DriverKind, [string, string, string]> = {
  diesel: ["Diesel", "Diesel", "डीज़ल"], toll: ["Toll", "Toll", "टोल"], food: ["Food", "Khana", "खाना"], repair: ["Repair", "Repair", "मरम्मत"], tyre: ["Tyre", "Tyre", "टायर"], loading: ["Loading", "Loading", "लोडिंग"], challan: ["Fine", "Challan", "चालान"], other: ["Other", "Aur kuch", "और कुछ"],
  advance: ["You gave him", "Aapne diya", "आपने दिया"], freight: ["He got freight", "Bhaada use mila", "भाड़ा उसे मिला"], returned: ["He gave back", "Usne wapas diya", "उसने वापस दिया"], udhaar: ["Goods on udhaar", "Udhaar maal", "उधार माल"],
};
const worth = (e: DriverEntry) => (e.amountPaise > 0 ? formatRupees(e.amountPaise) : e.qty || "-");
/** What went wrong, in the page's language. The server answers in English. */
const whyNot = (t: Say, status: number) => (status === 409 ? t("The driver has just changed this. Look at it again.", "Driver ne ise abhi badla hai. Phir se dekho.", "ड्राइवर ने इसे अभी बदला है। फिर से देखें।") : status === 404 ? t("This connection has ended.", "Yeh connection band ho chuka hai.", "यह कनेक्शन बंद हो चुका है।") : status === 429 ? t("Too many tries. Wait a little.", "Bahut baar koshish hui. Thoda ruko.", "बहुत बार कोशिश हुई। थोड़ा रुकें।") : t("It did not go through. Try again.", "Nahi ho paya. Phir se karo.", "नहीं हो पाया। फिर से करें।"));

export function DriverOwn({ driver }: { driver: StaffRow }) {
  const w = useWork(); const t = useSay(); const call = w.call; const profileId = w.profile.id;
  const [link, setLink] = useState<DriverLink | null>(null); const [book, setBook] = useState<LinkBook | null>(null); const [code, setCode] = useState(""); const [msg, setMsg] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [busy, setBusy] = useState("");
  const { sheet, show, close } = useSheet<{ right: DriverEntry } | { wrong: DriverEntry } | { bill: string } | "end" | "all">();
  const pocket = usePocket(driver.id); const held = Math.round(Number(pocket?.currentBalance) || 0); const trips = tripsIn(w.file("trips.json"));
  const publish = useRef(false); const tidied = useRef("");

  const load = useCallback(async () => {
    try {
      const res = await call<DriverLink[]>("driver-links"); if (res.status >= 300) return;
      const mine = (Array.isArray(res.data) ? res.data : []).find((l) => l.staffId === driver.id && sameBusiness(l.profileId, profileId)) ?? null; setLink(mine);
      if (mine?.status !== "active") { setBook(null); return; }
      const one = await call<LinkBook>(`driver-links/${mine.id}`); if (one.status < 300 && one.data) setBook(one.data);
    } catch { /* no line: what was last seen stays */ }
  }, [call, driver.id, profileId]);
  const kept = useRef(load); kept.current = load;
  useEffect(() => { void kept.current(); const timer = setInterval(() => { if (document.visibilityState === "visible") void kept.current(); }, 60_000); return () => clearInterval(timer); }, [driver.id, profileId]);

  /* What he sees of his trips and the money with him follows the owner's books. Sent only when something was
     answered or changed on this page: a page left open knows less than the owner's phone, and must not write over it. */
  const share = shareOf(trips, driver.id, held); const text = JSON.stringify(share); const last = useRef(text);
  useEffect(() => {
    if (!book || (!publish.current && last.current === text)) return;
    publish.current = false; last.current = text; void call(`driver-links/${book.link.id}/share`, { method: "PUT", body: { share: JSON.parse(text) } }).catch(() => undefined);
  }, [book, text, call]);

  /* Written for an answer that no longer stands (on the phone, or before he corrected it): taken out. */
  const { entries, push, reload } = w;
  useEffect(() => {
    if (!book) return; const key = JSON.stringify(book.entries.map((e) => [e.id, e.rev, e.status])); if (tidied.current === key) return; tidied.current = key;
    void (async () => { const stray = new Set((await Promise.all(book.entries.map(strayIds))).flat()); const rows = entries.filter((e) => stray.has(e.id)); if (rows.length > 0 && (await push(rows.map((e) => removeItem(e, new Date().toISOString()))))) reload(); })().catch(() => undefined);
  }, [book, entries, push, reload]);

  const after = async (said: string) => { publish.current = true; setOk(said); w.reload(); await load(); };
  /** "Right": the books, then the server. `there`: it is in the books already. */
  async function right(e: DriverEntry, how: { accountId: string; customerId: string; amountPaise: number; there: boolean }): Promise<string | null> {
    if (!book) return word(w.lang, "failed");
    const now = new Date().toISOString(); let items: ReturnType<typeof newItem>[] = [];
    if (!how.there) {
      const pocketId = e.kind === "udhaar" ? "" : await w.pocket(driver.id); if (pocketId === null) return word(w.lang, "failed");
      const trip = trips.find((x) => x.id === e.tripId) ?? null; const sum = w.tripBook().sheets.find((x) => x.trip.id === e.tripId);
      const plans = plansFor({ ...e, amountPaise: how.amountPaise }, { driver, pocketId, trip: trip ? { id: trip.id, number: trip.number, vehicleId: trip.vehicleId, customerId: trip.customerId } : null, vehicleId: driver.vehicleId, duePaise: sum?.duePaise ?? 0, leftPaise: sum?.unwrittenPaise ?? 0, accountId: how.accountId, customerId: how.customerId });
      items = await Promise.all(plans.map(async (p, i) => newItem(p, { profile: w.profile, id: await eventId(e.id, e.rev, i), at: timeOf(e.day, w.today, now), now })));
      if (!(await w.push(items))) return word(w.lang, "failed");
    }
    const res = await call(`driver-links/${book.link.id}/entries/${e.id}/decide`, { method: "POST", body: { rev: e.rev, ok: true, eventIds: items.map((x) => x.event.id) } });
    if (res.status >= 300) { if ((res.status === 409 || res.status === 404) && items.length > 0) await w.push(items.map((x) => ({ ...x, isDeleted: true }))); await load(); return whyNot(t, res.status); }
    return null;
  }
  async function wrong(e: DriverEntry, reason: string): Promise<string | null> {
    if (!book) return word(w.lang, "failed");
    const ids = new Set([...(await idsUpTo(e.id, e.rev)), ...e.eventIds]); const rows = w.entries.filter((x) => ids.has(x.id));
    if (w.partial && rows.length < e.eventIds.length) return t("This entry is too old to change here. Do it in the phone app.", "Yeh entry yahan ke liye purani hai. Phone app mein karo.", "यह एंट्री यहाँ के लिए पुरानी है। फ़ोन ऐप में करें।");
    const res = await call(`driver-links/${book.link.id}/entries/${e.id}/decide`, { method: "POST", body: { rev: e.rev, ok: false, reason: reason.trim().slice(0, 200) } });
    if (res.status >= 300) { await load(); return whyNot(t, res.status); }
    if (rows.length > 0) await w.push(rows.map((x) => removeItem(x, new Date().toISOString())));
    return null;
  }
  async function act(key: string, work: () => Promise<string | null>) { if (busy) return; setBusy(key); setMsg(null); setOk(null); try { setMsg(await work()); } catch { setMsg(word(w.lang, "offline")); } finally { setBusy(""); } }
  const make = () => act("code", async () => {
    const res = await call<DriverLink & { code: string }>("driver-links", { method: "POST", body: { profileId, staffId: driver.id, driverName: driver.name.trim().slice(0, 80), ownerLabel: w.businessName.trim().slice(0, 80) } });
    if (res.status >= 300 || !res.data?.code) return whyNot(t, res.status);
    setCode(res.data.code); setLink(res.data); void call(`driver-links/${res.data.id}/share`, { method: "PUT", body: { share } }).catch(() => undefined); return null;
  });
  const bill = (id: string) => act(id, async () => { const res = await call<{ mime?: string; base64?: string }>(`driver-links/${book?.link.id}/entries/${id}/photo`); if (res.status >= 300 || !/^image\/[a-z]+$/.test(res.data?.mime ?? "")) return whyNot(t, res.status); show({ bill: `data:${res.data.mime};base64,${res.data.base64}` }); return null; });

  const his = new Set((book?.entries ?? []).flatMap((e) => e.eventIds));
  const route = (id: string) => { const x = trips.find((y) => y.id === id); return x ? { number: x.number, name: [x.from, x.to].filter(Boolean).join(" → ") } : null; };
  const thereOf = (e: DriverEntry): WEntry | null => { const x = trips.find((y) => y.id === e.tripId); return e.status === "sent" ? alreadyThere(e, w.entries, { tripId: x?.id ?? "", vehicleId: x?.vehicleId || driver.vehicleId, staffId: driver.id }, his) : null; };
  const waiting = (book?.entries ?? []).filter((e) => e.status === "sent").sort((a, b) => a.day.localeCompare(b.day)); const back = (book?.entries ?? []).filter((e) => e.status === "wrong"); const done = (book?.entries ?? []).filter((e) => e.status === "confirmed").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const plain = waiting.filter((e) => isSpent(e.kind) && !thereOf(e)); const total = plain.reduce((s, e) => s + e.amountPaise, 0);
  const facts = (e: DriverEntry) => [dayWord(w.lang, e.day), route(e.tripId)?.number ?? t("not on a trip", "kisi trip ka nahi", "किसी ट्रिप का नहीं"), route(e.tripId)?.name, e.party, [e.item, e.qty].filter(Boolean).join(" "), e.ml ? `${litres(e.ml)} L${e.amountPaise > 0 ? ` × ${formatRupees(Math.round((e.amountPaise * 1000) / e.ml))}` : ""}` : "", e.km ? `${e.km.toLocaleString("en-IN")} km` : "", e.note].filter(Boolean).join(" · ");
  const was = (e: DriverEntry) => { const sums = (e.history ?? []).filter((h) => h.by === "driver" && h.amountPaise).map((h) => h.amountPaise as number); const p = sums[sums.length - 2]; return p !== undefined && p !== e.amountPaise ? p : null; };
  const kind = (e: DriverEntry) => t(...KIND[e.kind]);
  const joined = link?.status === "active"; const codeText = t(`${link?.ownerLabel || "Your owner"} wants to keep your trip account with you on AQVIK.\n1. Open this: ${driverUrl(code)}\n2. See that the code is ${spaced(code)} and press "Connect"\nNo app and no email needed. It works once, for 48 hours. Do not give it to anyone else.`, `${link?.ownerLabel || "Aapke malik"} aapke saath trip ka hisaab AQVIK par rakhna chahte hain.\n1. Yeh kholo: ${driverUrl(code)}\n2. Code ${spaced(code)} dekh kar "Judo" dabao\nApp ya email nahi chahiye. Ek hi baar chalega, 48 ghante tak. Kisi aur ko mat dena.`, `${link?.ownerLabel || "आपके मालिक"} आपके साथ ट्रिप का हिसाब AQVIK पर रखना चाहते हैं।\n1. यह खोलें: ${driverUrl(code)}\n2. कोड ${spaced(code)} देखकर "जुड़ें" दबाएँ\nऐप या ईमेल नहीं चाहिए। एक ही बार चलेगा, 48 घंटे तक। किसी और को न दें।`);

  return (
    <Panel title={t("Entries he writes himself", "Jo wo khud likhta hai", "जो वह ख़ुद लिखता है")}>
      {code && !joined ? <div className="grid gap-3"><p className="text-sm text-muted">{t(`Send this to ${driver.name}. He opens the link on his phone and presses Connect. It works once, for 48 hours. Open it on his phone, not here.`, `Yeh ${driver.name} ko bhejo. Wo apne phone par link kholkar "Judo" dabayega. Ek hi baar chalega, 48 ghante tak. Yahan nahi, uske phone par kholna hai.`, `यह ${driver.name} को भेजें। वह अपने फ़ोन पर लिंक खोलकर "जुड़ें" दबाएगा। एक ही बार चलेगा, 48 घंटे तक। यहाँ नहीं, उसके फ़ोन पर खोलना है।`)}</p><p className="text-3xl font-semibold tabular-nums tracking-wide">{spaced(code)}</p>
        <div className="flex flex-wrap gap-2"><a href={whatsappUrl(driver.phone, codeText)} target="_blank" rel="noopener noreferrer" className={primary}><MessageCircle aria-hidden="true" className="size-4" />{t("Send on WhatsApp", "WhatsApp par bhejo", "व्हाट्सऐप पर भेजें")}</a><button type="button" onClick={() => void load()} className={button}>{t("He has joined", "Usne jod liya", "उसने जोड़ लिया")}</button></div></div>
        : !joined ? <div className="grid gap-3"><p className="text-sm text-muted">{link ? t("A code was made and is not used yet. Make a new one if it was lost.", "Code ban chuka hai, abhi laga nahi. Kho gaya ho to naya banao.", "कोड बन चुका है, अभी लगा नहीं। खो गया हो तो नया बनाएँ।") : t(`${driver.name} writes his diesel, toll and freight on his own phone. It comes here and enters your books only when you say it is right.`, `${driver.name} apna diesel, toll aur bhaada apne phone par likhega. Yahan aayega, aur aap sahi bologe tabhi khate mein judega.`, `${driver.name} अपना डीज़ल, टोल और भाड़ा अपने फ़ोन पर लिखेगा। यहाँ आएगा, और आप सही बोलेंगे तभी खाते में जुड़ेगा।`)}</p>
          <button type="button" disabled={busy !== ""} onClick={() => void make()} className={`${button} w-fit`}>{link ? t("Make a new code", "Naya code banao", "नया कोड बनाएँ") : t("Make a code for him", "Uske liye code banao", "उसके लिए कोड बनाएँ")}</button></div>
          : <div className="grid gap-4">
            {(book?.settlements ?? []).filter((s) => s.status === "disputed").map((s) => <p key={s.tripId} className="rounded-xl bg-red-400/10 px-3 py-2.5 text-sm"><Open kind="trip" id={s.tripId}>{s.tripNumber}</Open>: {t("he says the account is not right", "wo bolta hai hisaab sahi nahi", "वह कहता है हिसाब सही नहीं")}{s.reason ? ` - ${s.reason}` : ""}</p>)}
            {waiting.length === 0 ? <p className="text-sm text-muted">{done.length + back.length === 0 ? t("He is connected. What he writes will come here.", "Wo jud gaya hai. Jo likhega yahan aayega.", "वह जुड़ गया है। जो लिखेगा यहाँ आएगा।") : t("Nothing is waiting for you.", "Aapke liye kuch baaki nahi.", "आपके लिए कुछ बाकी नहीं।")}</p> : <p className="text-sm text-warning">{t(`${waiting.length} to check`, `${waiting.length} dekhna baaki`, `${waiting.length} देखना बाकी`)}</p>}
            {waiting.length > 0 ? <ul className="grid gap-3">{waiting.map((e) => { const there = thereOf(e); const old = was(e); return (
              <li key={`${e.id}-${e.rev}`} className="grid gap-2 rounded-xl border border-hairline-strong p-3 text-sm">
                <span className="flex items-start justify-between gap-3"><b className="font-medium">{kind(e)}</b><b className="tabular-nums">{worth(e)}</b></span><span className="text-xs text-muted">{facts(e)}</span>
                {old !== null ? <span className="text-xs text-warning">{t(`It was ${formatRupees(old)} before he corrected it.`, `Pehle ${formatRupees(old)} likha tha, ab badla hai.`, `पहले ${formatRupees(old)} लिखा था, अब बदला है।`)}</span> : null}
                {there ? <span className="rounded-lg bg-warning/10 px-3 py-2 text-xs">{t("Something like it is in your books already", "Aisi ek entry aapke khate mein pehle se hai", "ऐसी एक एंट्री आपके खाते में पहले से है")}: {[categoryName(there.categoryId) ? categoryLabel(categoryName(there.categoryId) ?? "", w.lang) : there.note, formatRupees(Number(there.amount) || 0), dayWord(w.lang, dayOf(there.occurredAt))].filter(Boolean).join(" · ")}</span> : null}
                <span className="flex flex-wrap gap-2">
                  {there ? <button type="button" disabled={busy !== ""} className={small} onClick={() => void act(e.id, async () => { const no = await right(e, { accountId: "", customerId: "", amountPaise: e.amountPaise, there: true }); if (!no) await after(t("Noted. Nothing was written twice.", "Theek hai. Dobara nahi likha.", "ठीक है। दोबारा नहीं लिखा।")); return no; })}>{t("It is the same", "Yeh wahi hai", "यह वही है")}</button> : null}
                  <button type="button" disabled={busy !== ""} className={small} onClick={() => { setMsg(null); setOk(null); if (isSpent(e.kind) || (e.kind === "freight" && !e.party)) void act(e.id, async () => { const no = await right(e, { accountId: "", customerId: "", amountPaise: e.amountPaise, there: false }); if (!no) await after(t("Written in your books.", "Khate mein likh diya.", "खाते में लिख दिया।")); return no; }); else show({ right: e }); }}>{there ? t("It is another one", "Yeh doosri hai", "यह दूसरी है") : t("Right", "Sahi hai", "सही है")}</button>
                  <button type="button" disabled={busy !== ""} className={`${small} text-muted`} onClick={() => show({ wrong: e })}>{t("Wrong", "Galat hai", "ग़लत है")}</button>
                  {e.hasPhoto ? <button type="button" disabled={busy !== ""} className={small} onClick={() => void bill(e.id)}>{t("See the bill", "Bill dekho", "बिल देखें")}</button> : <span className="self-center text-xs text-muted">{t("no photo of a bill", "bill ki photo nahi", "बिल की फ़ोटो नहीं")}</span>}
                </span>
              </li>); })}</ul> : null}
            {plain.length > 1 ? <button type="button" disabled={busy !== ""} onClick={() => show("all")} className={`${button} !whitespace-normal`}>{t(`All ${plain.length} expenses are right: ${formatRupees(total)}`, `Saare ${plain.length} kharche sahi hain: ${formatRupees(total)}`, `सारे ${plain.length} ख़र्च सही हैं: ${formatRupees(total)}`)}</button> : null}
            <SendTrips book={book} driver={driver} trips={trips} pocketId={pocket?.id ?? ""} held={held} onSaid={async (no) => { setMsg(no); setOk(no ? null : t("Sent. He will say if it is right.", "Bhej diya. Wo batayega sahi hai ya nahi.", "भेज दिया। वह बताएगा सही है या नहीं।")); await load(); }} />
            {back.length > 0 ? <ul>{back.map((e) => <li key={e.id} className="flex justify-between gap-3 border-t border-hairline py-2.5 text-sm first:border-0"><span className="min-w-0">{kind(e)}<span className="block text-xs text-muted">{facts(e)}</span><span className="block text-xs text-warning">{t("Sent back to him", "Uske paas wapas", "उसके पास वापस")}{e.reason ? `: ${e.reason}` : ""}</span></span><span className="tabular-nums">{worth(e)}</span></li>)}</ul> : null}
            {done.length > 0 ? <details><summary className="cursor-pointer text-sm text-muted">{t("Already right", "Jo sahi ho chuke", "जो सही हो चुके")} ({done.length})</summary><ul>{done.slice(0, 60).map((e) => <li key={e.id} className="flex items-center justify-between gap-3 border-t border-hairline py-2.5 text-sm first:border-0"><span className="min-w-0 flex-1">{kind(e)}<span className="block text-xs text-muted">{facts(e)}</span></span><span className="tabular-nums">{worth(e)}</span><button type="button" onClick={() => show({ wrong: e })} className={`${small} text-muted`}>{t("Wrong", "Galat hai", "ग़लत है")}</button></li>)}</ul></details> : null}
          </div>}
      {msg ? <p role="alert" className="mt-3 text-sm text-red-400">{msg}</p> : ok ? <p role="status" className="mt-3 text-sm text-emerald-400">{ok}</p> : null}
      {link ? <button type="button" onClick={() => show("end")} className={`${small} mt-4 text-muted`}>{t("End this connection", "Connection band karo", "कनेक्शन बंद करें")}</button> : null}

      {sheet === "end" && link ? <Sheet title={driver.name} onClose={close}><Confirm label={t("End this connection", "Connection band karo", "कनेक्शन बंद करें")} onDone={close} text={t("He can no longer write or see anything here. What you said is right stays in your books.", "Ab wo yahan na kuch likh payega na dekh payega. Jo aapne sahi bola wo khate mein rahega.", "अब वह यहाँ न कुछ लिख पाएगा न देख पाएगा। जो आपने सही बोला वह खाते में रहेगा।")} onYes={async () => { const res = await call(`driver-links/${link.id}`, { method: "DELETE" }); if (res.status >= 300) return whyNot(t, res.status); setCode(""); setBook(null); await load(); return null; }} /></Sheet> : null}
      {sheet === "all" ? <Sheet title={t("All right?", "Sab sahi?", "सब सही?")} onClose={close}><ActionForm fields={[]} label={t("Yes, all right", "Haan, sab sahi", "हाँ, सब सही")} onDone={close} below={() => t(`${plain.length} expenses, ${formatRupees(total)}, will be written in your books from the money with him.`, `${plain.length} kharche, ${formatRupees(total)}, uske paas ke paise se khate mein likhe jayenge.`, `${plain.length} ख़र्च, ${formatRupees(total)}, उसके पास के पैसे से खाते में लिखे जाएँगे।`)}
        onSave={async () => { for (const e of plain) { const no = await right(e, { accountId: "", customerId: "", amountPaise: e.amountPaise, there: false }); if (no) return no; } await after(t("Written in your books.", "Khate mein likh diya.", "खाते में लिख दिया।")); return null; }} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "bill" in sheet ? <Sheet title={t("Bill", "Bill", "बिल")} onClose={close} wide><img src={sheet.bill} alt="" className="w-full rounded-xl" /></Sheet> : null}
      {sheet && typeof sheet === "object" && "wrong" in sheet ? <Sheet title={`${kind(sheet.wrong)}: ${worth(sheet.wrong)}`} onClose={close}><ActionForm onDone={close} label={t("Send back to him", "Use wapas bhejo", "उसे वापस भेजें")} fields={[{ k: "why", label: t("What is wrong?", "Kya galat hai?", "क्या ग़लत है?"), optional: true, wide: true }]}
        below={() => (sheet.wrong.status === "confirmed" ? t("It comes out of your books, and he can correct it.", "Khate se hat jayega, aur wo ise theek kar sakega.", "खाते से हट जाएगा, और वह इसे ठीक कर सकेगा।") : t("He can correct it and send it again.", "Wo ise theek karke phir bhej sakega.", "वह इसे ठीक करके फिर भेज सकेगा।"))}
        onSave={async (v) => { const no = await wrong(sheet.wrong, v.why ?? ""); if (!no) await after(t("Sent back to him.", "Uske paas wapas gaya.", "उसके पास वापस गया।")); return no; }} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "right" in sheet ? <Sheet title={`${kind(sheet.right)}: ${worth(sheet.right)}`} onClose={close}><RightForm e={sheet.right} tripCustomer={trips.find((x) => x.id === sheet.right.tripId)?.customerId ?? ""} onDone={close} onRight={async (how) => { const no = await right(sheet.right, { ...how, there: false }); if (!no) await after(t("Written in your books.", "Khate mein likh diya.", "खाते में लिख दिया।")); return no; }} /></Sheet> : null}
    </Panel>
  );
}

/** What only the owner knows: his account, whose khata, and what the goods come to. */
function RightForm({ e, tripCustomer, onRight, onDone }: { e: DriverEntry; tripCustomer: string; onRight: (how: { accountId: string; customerId: string; amountPaise: number }) => Promise<string | null>; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const goods = e.kind === "udhaar"; const written = e.party.trim(); const own = w.accounts.filter((a) => !a.driverId);
  const like = w.people.find((p) => p.partyType !== "supplier" && !w.staffIds.has(p.id) && p.name.trim().toLowerCase() === written.toLowerCase());
  const count = goods ? Number(/^\s*(\d+(?:\.\d{1,3})?)/.exec(e.qty)?.[1] ?? 0) : 0;
  const byRate = (rate: string | undefined) => { const each = rupeesToPaise(rate ?? ""); return each && count > 0 ? Math.round((each * Math.round(count * 1000)) / 1000) : null; };
  return <ActionForm onDone={onDone} label={t("Right, write it", "Sahi hai, likho", "सही है, लिखें")} start={{ party: written ? like?.id ?? NEW + written : tripCustomer, worth: e.amountPaise > 0 ? String(e.amountPaise / 100) : "" }} fields={[
    ...(asksAccount(e.kind) ? [{ k: "account", label: e.kind === "advance" ? t("From which account did you give it?", "Aapne kis account se diya?", "आपने किस खाते से दिया?") : t("It came into which account?", "Kis account mein aaya?", "किस खाते में आया?"), type: "select" as const, wide: true, optional: own.length !== 1, options: own.map((a) => [a.id, a.name] as const) }]
      : [{ k: "party", label: goods ? t("Whose khata?", "Kiske khate mein?", "किसके खाते में?") : t("Who paid?", "Kisne diya?", "किसने दिया?"), type: "party" as const, kind: "customer" as const }]),
    ...(goods && count > 0 ? [{ k: "rate", label: t(`Rate (₹) for each of ${e.qty}`, `Rate (₹), ${e.qty} ka`, `रेट (₹), ${e.qty} का`), type: "money" as const, optional: true }] : []),
    ...(goods ? [{ k: "worth", label: t("Or the total (₹)", "Ya poora (₹)", "या पूरा (₹)"), type: "money" as const, optional: true }] : [])]}
    below={(v) => { const p = byRate(v.rate); return p ? <span className="flex justify-between gap-3 rounded-xl border border-hairline-strong px-3 py-2.5 text-foreground"><span>{t("It comes to", "Kul", "कुल")}</span><b className="tabular-nums">{formatRupees(p)}</b></span> : null; }}
    onSave={async (v) => {
      const amountPaise = goods ? byRate(v.rate) ?? rupeesToPaise(v.worth ?? "") ?? 0 : e.amountPaise;
      if (amountPaise <= 0) return t("Write the rate or the total. Your driver did not know it.", "Rate ya poora paisa likho. Driver ko pata nahi tha.", "रेट या पूरा पैसा लिखें। ड्राइवर को पता नहीं था।");
      if (asksAccount(e.kind)) return v.account ? onRight({ accountId: v.account, customerId: "", amountPaise }) : word(w.lang, "pAccount");
      const customerId = await partyId(w, v.party ?? "", "customer"); return customerId ? onRight({ accountId: "", customerId, amountPaise }) : t("Choose the customer.", "Customer chuno.", "ग्राहक चुनें।");
    }} />;
}

/** Finished trips whose account he has not agreed to: sent with one press, once nothing of the trip is waiting. */
function SendTrips({ book, driver, trips, pocketId, held, onSaid }: { book: LinkBook | null; driver: StaffRow; trips: ReturnType<typeof tripsIn>; pocketId: string; held: number; onSaid: (no: string | null) => Promise<void> }) {
  const w = useWork(); const t = useSay(); const [busy, setBusy] = useState(false);
  if (!book || !pocketId) return null;
  const rows = trips.filter((x) => x.driverId === driver.id && x.status !== "open" && w.entries.some((e) => ofTrip(e, x.id))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((trip) => {
    const c = tripCash(w.entries, pocketId, trip.id, held, new Map(w.tripBook().paid.filter((p) => p.tripId === trip.id).map((p) => [p.paymentId, p.paise])), driver.id); const s = book.settlements.find((x) => x.tripId === trip.id);
    return { trip, c, s, moved: s !== undefined && changedSince(s.figures, c), waits: book.entries.filter((e) => e.tripId === trip.id && (e.status === "sent" || e.status === "wrong")).length };
  }).filter((r) => r.c.givenPaise + r.c.freightPaise + r.c.spentPaise + r.c.returnedPaise + r.c.keptPaise > 0);
  if (rows.length === 0) return null;
  async function send(r: (typeof rows)[number]) {
    setBusy(true);
    try { const { beforePaise, givenPaise, freightPaise, spentPaise, keptPaise, returnedPaise, otherPaise, nowPaise } = r.c; const res = await w.call(`driver-links/${book?.link.id}/settlements/${r.trip.id}`, { method: "PUT", body: { tripNumber: r.trip.number, route: `${r.trip.from} → ${r.trip.to}`.slice(0, 160), figures: { beforePaise, givenPaise, freightPaise, spentPaise, keptPaise, returnedPaise, otherPaise, nowPaise } } }); await onSaid(res.status >= 300 ? whyNot(t, res.status) : null); } catch { await onSaid(word(w.lang, "offline")); } finally { setBusy(false); }
  }
  return <div><p className="mb-1 text-sm font-medium">{t("Finished trips: his yes on the account", "Poori hui trip: hisaab par uski haan", "पूरी हुई ट्रिप: हिसाब पर उसकी हाँ")}</p><ul>{rows.map((r) => <li key={r.trip.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline py-2.5 text-sm first:border-0"><span className="min-w-0 flex-1 basis-48"><Open kind="trip" id={r.trip.id}>{r.trip.number}</Open> · {r.trip.from} → {r.trip.to}
    <span className={`block text-xs ${r.s?.status === "agreed" && !r.moved ? "text-emerald-400" : r.s?.status === "disputed" ? "text-red-400" : "text-muted"}`}>{r.waits > 0 ? t(`${r.waits} of his entries come first`, `Pehle uski ${r.waits} entry dekho`, `पहले उसकी ${r.waits} एंट्री देखें`) : !r.s ? t("Not sent yet", "Abhi nahi bheja", "अभी नहीं भेजा") : r.moved ? t("Changed since it was sent", "Bhejne ke baad badla hai", "भेजने के बाद बदला है") : r.s.status === "agreed" ? t("He said yes", "Usne haan bola", "उसने हाँ बोला") : r.s.status === "disputed" ? t("He said it is not right", "Usne bola sahi nahi", "उसने बोला सही नहीं") : t("Waiting for him", "Uske jawab ka intezaar", "उसके जवाब का इंतज़ार")}</span></span>
    {r.waits === 0 && (!r.s || r.moved || r.s.status === "disputed" || r.s.status === "open") ? <button type="button" disabled={busy} onClick={() => void send(r)} className={small}>{r.s ? t("Send again", "Phir bhejo", "फिर भेजें") : t("Send to him", "Use bhejo", "उसे भेजें")}</button> : null}</li>)}</ul></div>;
}

/** On the first page: only when a driver has written something, or does not agree. */
export function DriverNotices() {
  const w = useWork(); const t = useSay(); const { call } = w; const profileId = w.profile.id; const [links, setLinks] = useState<DriverLink[]>([]); const hasDrivers = w.staff.some((s) => s.role === "driver");
  useEffect(() => { let on = true; if (!hasDrivers) return; void call<DriverLink[]>("driver-links").then((r) => { if (on && r.status < 300 && Array.isArray(r.data)) setLinks(r.data.filter((l) => sameBusiness(l.profileId, profileId) && (l.waiting > 0 || l.disputed > 0))); }).catch(() => undefined); return () => { on = false; }; }, [call, profileId, hasDrivers]);
  return links.length === 0 ? null : <div className="grid gap-2">{links.map((l) => <p key={l.id} className="rounded-xl bg-warning/10 px-4 py-3 text-sm"><Open kind="person" id={l.staffId}>{l.waiting > 0 ? t(`${l.driverName} wrote ${l.waiting} ${l.waiting === 1 ? "entry" : "entries"}. Check ${l.waiting === 1 ? "it" : "them"}.`, `${l.driverName} ne ${l.waiting} entry likhi. Dekh lo.`, `${l.driverName} ने ${l.waiting} एंट्री लिखी। देख लें।`) : t(`${l.driverName} does not agree with a trip's account.`, `${l.driverName} ek trip ke hisaab se sehmat nahi.`, `${l.driverName} एक ट्रिप के हिसाब से सहमत नहीं।`)}</Open></p>)}</div>;
}
