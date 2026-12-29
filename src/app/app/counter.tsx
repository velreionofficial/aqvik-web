"use client";

/**
 * A shop's counter on the website (S152): the sale in two presses, the last one
 * taken back when the wrong button was pressed, and the day's account with the
 * cash counted. The rules, the entries and the files are the app's ("Jaldi
 * bikri" and "Galla"), so a sale made on either side is the same sale.
 */
import { MessageCircle, Volume2, Undo2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import {
  accountsFor, cartBillLines, cartCount, cartNote, cartTotal, COUNTER_ITEMS, counterGrid, counterItems, expectedClosing, foldGalla, isLoose, LOOSE_STEPS, notesFor, openingFor, planSale, quantityForAmount,
  SALE_CATEGORY, saleItems, soldGoods, splitTotal, stepLabel, uncountedDays, withClose, withItemsReturned, withOne, withoutItem, withoutOne, withQuantity, type Cart, type DayClose, type GallaEvent, type SaleMode,
} from "@/lib/app/core/counter";
import { formatScaled } from "@/lib/app/core/money";
import type { SavedProduct } from "@/lib/app/core/small";
import { withSold } from "@/lib/app/core/stock";
import { categoryId } from "@/lib/app/categories";
import { whatsappUrl } from "@/lib/app/overview";
import { rupeesToPaise } from "@/lib/app/profiles";
import { tagsOf } from "@/lib/app/books";
import { newItem, removeItem, type WEntry } from "@/lib/app/writes";
import { dayWord, word } from "@/lib/app/words";
import { button, primary } from "./details";
import { field } from "./entry";
import { Heading, Panel } from "./home";
import { Talk } from "./talk";
import { chipOf, isNew, NEW, partyId, rs, Sheet, small, Tiles, useSay, useWork, type Work } from "./work";

const GOODS = "products.json"; const CLOSES = "galla.json";
const productsOf = (f: unknown): SavedProduct[] => (Array.isArray(f) ? (f as SavedProduct[]) : []).filter((p) => p && typeof p.name === "string");
const closesOf = (f: unknown): DayClose[] => (Array.isArray(f) ? (f as DayClose[]) : []).filter((c) => c && typeof c.date === "string");
const localDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA");
const text2 = (paise: number) => (paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2));
/** The entries of some days as the day's account reads them: this shop's own, and home money that came out of the same till. */
function gallaOf(w: Work, from: string, to: string) {
  const type = new Map(w.accounts.map((a) => [a.id, a.type ?? null]));
  const list: GallaEvent[] = w.tillEntries.filter((e) => { const d = localDay(e.occurredAt); return d >= from && d <= to; }).map((e) => {
    const shop = tagsOf(e.tags).includes("book:shop");
    return { type: e.type, amount: Number(e.amount), accountType: e.accountId ? type.get(e.accountId) ?? w.tillTypes.get(e.accountId) ?? null : null, counterAccountType: e.counterAccountId ? type.get(e.counterAccountId) ?? w.tillTypes.get(e.counterAccountId) ?? null : null, tags: tagsOf(e.tags).join(","), borrowLendId: shop ? e.borrowLendId ?? null : null };
  });
  return foldGalla(list, new Set(w.people.filter((p) => p.partyType !== "supplier" && !w.staffIds.has(p.id)).map((p) => p.id)));
}
interface Last { id: string; paise: number; mode: SaleMode; items: string; name: string; phone?: string; due: number }

export function CounterPage({ title }: { title: string }) {
  const w = useWork(); const t = useSay(); const [talking, setTalking] = useState(false);
  const products = useMemo(() => productsOf(w.file(GOODS)), [w]);
  const [cart, setCart] = useState<Cart>({}); const [amount, setAmount] = useState(""); const [gave, setGave] = useState(0); const [find, setFind] = useState(""); const [loose, setLoose] = useState<string | null>(null); const [looseRs, setLooseRs] = useState("");
  const [credit, setCredit] = useState(false); const [who, setWho] = useState(""); const [note, setNote] = useState("");
  const [last, setLast] = useState<Last | null>(null); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [busy, setBusy] = useState(false); const writing = useRef(false);
  /** This sale's entry: the same one when Save is pressed again after a lost answer. */
  const saleId = useRef("");
  const day = gallaOf(w, w.today, w.today);
  const grid = counterGrid(products, cart, find); const many = counterItems(products, products.length).length > COUNTER_ITEMS; const looseItem = loose ? products.find((p) => p.id === loose) : undefined;
  const asked = rupeesToPaise(amount) ?? 0; const customers = w.people.filter((p) => p.partyType !== "supplier" && !w.staffIds.has(p.id));
  const put = (next: Cart) => { setCart(next); const sum = cartTotal(next, products); setAmount(sum > 0 ? text2(sum) : ""); setGave(0); saleId.current = ""; };
  const nameOf = (p: SavedProduct) => [p.name, p.details].filter(Boolean).join(" ");
  const how = (m: SaleMode) => (m === "cash" ? t("Cash", "Cash", "नकद") : m === "upi" ? "UPI" : t("On udhaar", "Udhaar par", "उधार पर"));
  /** Where money of a kind can go: tills for cash; UPI wallets, then banks, for UPI. The first is taken unless another is chosen. */
  const placesFor = (mode: SaleMode) => accountsFor(mode, w.accounts.filter((a) => !a.driverId).map((a) => ({ id: a.id, name: a.name, type: a.type ?? "", isActive: true })));
  const [into, setInto] = useState<Record<string, string>>({});
  const wrongAmount = t("Write the amount.", "Rakam likho.", "रकम लिखें।");

  async function sell(mode: SaleMode) {
    if (writing.current) return; writing.current = true; setBusy(true); setMsg(null);
    try {
      const list = mode === "udhaar" ? [] : placesFor(mode); const account = (list.find((a) => a.id === into[mode]) ?? list[0])?.id ?? null;
      if (asked <= 0) { setMsg({ ok: false, text: wrongAmount }); return; }
      const customer = mode === "udhaar" ? await partyId(w, who, "customer") : "";
      if (customer === null) { setMsg({ ok: false, text: t("Could not add this name.", "Ye naam nahi juda.", "यह नाम नहीं जुड़ा।") }); return; }
      const lines = cartBillLines(cart, products);
      const plan = planSale({ mode, amountPaise: asked, accountId: account, customerId: customer || null, categoryId: mode === "udhaar" ? null : categoryId("income", SALE_CATEGORY[mode]), note: [cartNote(cart, products), note.trim()].filter(Boolean).join(" - ") });
      if ("problem" in plan) { setMsg({ ok: false, text: plan.problem === "account" ? (mode === "cash" ? t("Add a cash account first, on the Cash and bank page.", "Pehle Cash aur bank page par ek cash account jodo.", "पहले नकद और बैंक पेज पर एक नकद खाता जोड़ें।") : t("Add a bank or UPI account first, on the Cash and bank page.", "Pehle Cash aur bank page par bank ya UPI account jodo.", "पहले नकद और बैंक पेज पर बैंक या UPI खाता जोड़ें।")) : plan.problem === "customer" ? t("Choose the customer.", "Customer chuno.", "ग्राहक चुनें।") : wrongAmount }); return; }
      const id = (saleId.current ||= crypto.randomUUID()); const now = new Date().toISOString(); const items = saleItems(lines, asked);
      const item = newItem({ ...plan, note: plan.note ?? "", tags: plan.tags ?? [] }, { profile: w.profile, id, at: now, now });
      if (items) item.event.lineItems = items as unknown as NonNullable<WEntry["lineItems"]>;
      if (!(await w.push([item]))) { setMsg({ ok: false, text: word(w.lang, "failed") }); return; }
      if (lines.length > 0) await w.change(GOODS, (f) => { const list = productsOf(f); const used = new Set(Object.keys(cart)); return withSold(list, lines).map((p) => (used.has(p.id) ? { ...p, uses: (p.uses ?? 0) + 1 } : p)); });
      const person = customers.find((p) => p.id === customer);
      setLast({ id, paise: asked, mode, items: cartNote(cart, products), name: isNew(who) ? who.slice(NEW.length) : person?.name ?? "", phone: person?.phone, due: Math.max(0, person?.netPaise ?? 0) + asked });
      setMsg({ ok: true, text: `${rs(asked)} · ${how(mode)}: ${t("written", "likh diya", "लिख दिया")}` });
      saleId.current = ""; setCart({}); setAmount(""); setGave(0); setWho(""); setCredit(false); setNote(""); setFind(""); setLoose(null); w.reload();
    } catch { setMsg({ ok: false, text: word(w.lang, "offline") }); } finally { writing.current = false; setBusy(false); }
  }
  async function undo() {
    if (!last || writing.current) return; const e = w.entries.find((x) => x.id === last.id);
    if (!e) { setMsg({ ok: false, text: t("Wait a moment and press again.", "Ek second ruk kar phir dabao.", "एक सेकंड रुककर फिर दबाएँ।") }); w.reload(); return; }
    writing.current = true; setBusy(true);
    try {
      if (!(await w.push([removeItem(e, new Date().toISOString())]))) { setMsg({ ok: false, text: word(w.lang, "failed") }); return; }
      const goods = soldGoods(e.lineItems); if (goods.length > 0) await w.change(GOODS, (f) => withItemsReturned(productsOf(f), goods).products);
      setLast(null); setMsg({ ok: true, text: t("Taken back. The goods are in stock again.", "Wapas le liya. Saman stock mein laut gaya.", "वापस ले लिया। सामान स्टॉक में लौट गया।") }); w.reload();
    } catch { setMsg({ ok: false, text: word(w.lang, "offline") }); } finally { writing.current = false; setBusy(false); }
  }
  function slip() {
    if (!last) return; const upi = ((w.file("business.json") ?? {}) as { upiId?: string }).upiId?.trim();
    const body = [w.businessName ? `*${w.businessName}*` : "", last.items, `${t("Total", "Total", "कुल")}: ${rs(last.paise)}`, last.mode === "udhaar" ? t(`On credit. Total due now: ${rs(last.due)}`, `Udhaar par. Ab kul baaki: ${rs(last.due)}`, `उधार पर। अब कुल बाकी: ${rs(last.due)}`) : `${t("Paid", "Paisa mil gaya", "पैसा मिल गया")} (${how(last.mode)})`,
      last.mode === "udhaar" && upi ? `${t("Pay by UPI", "UPI se bharo", "UPI से भुगतान करें")}: ${upi}` : "", t("Thank you!", "Dhanyavaad!", "धन्यवाद!")].filter(Boolean).join("\n");
    window.open(whatsappUrl(last.phone, body), "_blank", "noopener");
  }

  return (
    <div className="grid gap-4 lg:gap-5" data-testid="counter">
      <Heading title={title} action={<button type="button" className={button} onClick={() => setTalking(true)}><Volume2 aria-hidden="true" className="size-4 text-primary" />{t("Write step by step", "Step by step likho", "एक-एक करके लिखें")}</button>} />
      <Tiles list={[[t("Sold today", "Aaj ki bikri", "आज की बिक्री"), rs(day.totalSales)], [t("Cash", "Cash", "नकद"), rs(day.sales.cash)], ["UPI", rs(day.sales.digital)], [t("On udhaar", "Udhaar par", "उधार पर"), rs(day.udhaarGiven)]]} />
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5 [&>*]:min-w-0">
        <Panel>
          <div className="grid gap-3">
            {last ? <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white/5 px-3 py-2.5 text-sm" data-testid="counter-last"><span className="min-w-0 flex-1 basis-40 [overflow-wrap:anywhere]"><span className="block text-xs text-muted">{t("Just written", "Abhi likha", "अभी लिखा")}</span>{[rs(last.paise), how(last.mode), last.name].filter(Boolean).join(" · ")}</span>
              <button type="button" className={small} disabled={busy} onClick={() => void undo()}><Undo2 aria-hidden="true" className="size-4" />{t("Take back", "Wapas lo", "वापस लें")}</button><button type="button" className={small} onClick={slip}><MessageCircle aria-hidden="true" className="size-4" />{t("Slip", "Parchi", "पर्ची")}</button></div> : null}
            {many ? <input value={find} onChange={(e) => setFind(e.target.value)} placeholder={t("Find an item", "Saman dhundho", "सामान खोजें")} aria-label={t("Find an item", "Saman dhundho", "सामान खोजें")} className={field} /> : null}
            {grid.length > 0 ? <div className="grid gap-2"><p className="text-xs text-muted">{cartCount(cart) > 0 ? `${formatScaled(Math.round(cartCount(cart) * 1000), 3)} ${t("items", "saman", "सामान")} · ${rs(cartTotal(cart, products))}` : t("Press an item to add one.", "Item dabao, ek judega.", "आइटम दबाएँ, एक जुड़ेगा।")}</p>
              <div className="flex flex-wrap gap-2">{grid.map((p) => { const n = cart[p.id] ?? 0; return <span key={p.id} className="inline-flex"><button type="button" className={`${chipOf(n > 0)} !whitespace-normal text-left ${n > 0 ? "!rounded-r-none" : ""}`} onClick={() => { if (isLoose(p)) { setLoose(p.id); setLooseRs(""); } else put(withOne(cart, p.id)); }}>{nameOf(p)} {n > 0 ? `×${formatScaled(n, 3)}` : `₹${p.rate}`}</button>
                {n > 0 ? <button type="button" aria-label={`${t("One less", "Ek kam", "एक कम")}: ${nameOf(p)}`} className={`${chipOf(true)} !rounded-l-none !border-l-0`} onClick={() => put(isLoose(p) ? withoutItem(cart, p.id) : withoutOne(cart, p.id))}>−</button> : null}</span>; })}</div>
              {looseItem ? <div className="grid gap-2 rounded-xl border border-hairline p-3 text-sm"><p>{nameOf(looseItem)} · ₹{looseItem.rate}</p><div className="flex flex-wrap gap-2">{LOOSE_STEPS.map((s) => <button key={s} type="button" className={small} onClick={() => put(withQuantity(cart, looseItem.id, s))}>+ {stepLabel(s, looseItem.unit)}</button>)}</div>
                <div className="flex gap-2"><input value={looseRs} onChange={(e) => setLooseRs(e.target.value)} inputMode="decimal" placeholder={t("or for how many rupees", "ya kitne rupaye ka", "या कितने रुपये का")} aria-label={t("For how many rupees", "Kitne rupaye ka", "कितने रुपये का")} className={field} />
                  <button type="button" className={button} onClick={() => { const q = quantityForAmount(looseItem, rupeesToPaise(looseRs) ?? 0); if (q) { put(withQuantity(cart, looseItem.id, q)); setLooseRs(""); setLoose(null); } }}>{t("Add", "Jodo", "जोड़ें")}</button></div></div> : null}</div> : null}
            <label className="grid gap-1.5 text-sm text-muted">{t("Amount (₹)", "Rakam (₹)", "रकम (₹)")}<input value={amount} onChange={(e) => { setAmount(e.target.value); setGave(0); saleId.current = ""; }} inputMode="decimal" autoComplete="off" className={`${field} text-xl`} data-testid="counter-amount" /></label>
            {asked > 0 && !credit ? <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-xs text-muted">{t("Customer gave", "Grahak ne diya", "ग्राहक ने दिया")}</span>{notesFor(asked).map((n) => <button key={n} type="button" aria-pressed={gave === n} className={chipOf(gave === n)} onClick={() => setGave(gave === n ? 0 : n)}>{rs(n)}</button>)}
              {gave > 0 ? <span className="font-semibold text-emerald-400" data-testid="counter-return">{t(`Give back ${rs(gave - asked)}`, `Wapas do ${rs(gave - asked)}`, `वापस दें ${rs(gave - asked)}`)}</span> : null}</div> : null}
            {credit ? <div className="grid gap-2 rounded-xl border border-hairline p-3"><label className="grid gap-1.5 text-sm text-muted">{t("Which customer?", "Kaunsa customer?", "कौन सा ग्राहक?")}<select value={isNew(who) ? NEW : who} onChange={(e) => setWho(e.target.value)} className={field}><option value="">{t("Choose", "Chuno", "चुनें")}</option><option value={NEW}>{t("+ New name", "+ Naya naam", "+ नया नाम")}</option>{customers.map((p) => <option key={p.id} value={p.id}>{p.name}{(p.netPaise ?? 0) > 0 ? ` (${rs(p.netPaise ?? 0)})` : ""}</option>)}</select></label>
              {isNew(who) ? <input value={who.slice(NEW.length)} onChange={(e) => setWho(NEW + e.target.value)} placeholder={t("New name", "Naya naam", "नया नाम")} aria-label={t("New name", "Naya naam", "नया नाम")} maxLength={60} className={field} /> : null}
              <button type="button" disabled={busy || !who.replace(NEW, "").trim()} className={primary} onClick={() => void sell("udhaar")}>{t("Save on udhaar", "Udhaar par likho", "उधार पर लिखें")}</button></div> : null}
            <div className="grid grid-cols-3 gap-2">
              <button type="button" disabled={busy} className={`${primary} min-h-12`} onClick={() => void sell("cash")}>{t("Cash", "Cash", "नकद")}</button><button type="button" disabled={busy} className={`${primary} min-h-12`} onClick={() => void sell("upi")}>UPI</button>
              <button type="button" aria-pressed={credit} disabled={busy} className={`${button} min-h-12`} onClick={() => setCredit((c) => !c)}>{t("Udhaar", "Udhaar", "उधार")}</button>
            </div>
            {(["cash", "upi"] as const).filter((m) => placesFor(m).length > 1).map((m) => <label key={m} className="flex items-center gap-3 text-xs text-muted"><span className="shrink-0">{how(m)} {t("goes into", "kahan jayega", "कहाँ जाएगा")}</span><select value={into[m] ?? ""} onChange={(e) => setInto((x) => ({ ...x, [m]: e.target.value }))} className={`${field} !min-h-10 text-sm`}>{placesFor(m).map((a, i) => <option key={a.id} value={i === 0 ? "" : a.id}>{a.name}</option>)}</select></label>)}
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("What was sold (optional)", "Kya bika (zaroori nahi)", "क्या बिका (ज़रूरी नहीं)")} aria-label={t("What was sold", "Kya bika", "क्या बिका")} maxLength={120} className={field} />
            {msg ? <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-400" : "text-red-400"}`}>{msg.text}</p> : null}
          </div>
        </Panel>
        <DayPanel key={w.today} day={day} />
      </div>
      {talking ? <Sheet title={t("Write step by step", "Step by step likho", "एक-एक करके लिखें")} onClose={() => setTalking(false)}><Talk start={null} /></Sheet> : null}
    </div>
  );
}

/** The day on one card: what came, what went, and the cash counted against it. */
function DayPanel({ day }: { day: ReturnType<typeof gallaOf> }) {
  const w = useWork(); const t = useSay(); const closes = closesOf(w.file(CLOSES)); const saved = closes.find((c) => c.date === w.today);
  const gap = uncountedDays(w.today, closes); const start = Math.max(0, openingFor(w.today, closes) + (gap ? gallaOf(w, gap.from, gap.to).cashChange : 0));
  const [opening, setOpening] = useState<string | null>(null); const [counted, setCounted] = useState<string | null>(null); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const openText = opening ?? text2(saved?.openingPaise ?? start); const countText = counted ?? (saved ? text2(saved.countedPaise) : "");
  const zero = (s: string) => (s.trim() === "0" ? 0 : rupeesToPaise(s)); const openPaise = openText.trim() === "" ? 0 : zero(openText); const countPaise = countText.trim() === "" ? null : zero(countText);
  const expected = openPaise === null ? null : expectedClosing(openPaise, day); const diff = expected === null || countPaise === null ? null : countPaise - expected;
  const out = splitTotal(day.shopExpense) + splitTotal(day.supplierPaid) + day.homeFromCash;
  const verdict = diff === null ? "" : diff === 0 ? t("It matches exactly.", "Bilkul mel kha gaya.", "बिल्कुल मेल खा गया।") : diff > 0 ? t(`${rs(diff)} extra`, `${rs(diff)} zyada hai`, `${rs(diff)} ज़्यादा है`) : t(`${rs(-diff)} short`, `${rs(-diff)} kam hai`, `${rs(-diff)} कम है`);
  async function close() {
    if (openPaise === null || countPaise === null || expected === null || diff === null) { setMsg(t("Count the cash and write it.", "Cash gin kar likho.", "नकद गिनकर लिखें।")); return; }
    setBusy(true); const now = new Date().toISOString();
    const ok = await w.change(CLOSES, (f) => withClose(closesOf(f), { date: w.today, openingPaise: openPaise, expectedPaise: expected, countedPaise: countPaise, diffPaise: diff, savedAt: now })).catch(() => false);
    setBusy(false); setMsg(ok ? t("The day is closed.", "Din band ho gaya.", "दिन बंद हो गया।") : word(w.lang, "failed")); if (ok) w.reload();
  }
  function share() {
    const line = (l: string, v: string) => `${l}: ${v}`;
    window.open(whatsappUrl(undefined, [`*${t("Shop account", "Dukaan ka hisaab", "दुकान का हिसाब")}, ${dayWord(w.lang, w.today)}*`, line(t("Sale", "Bikri", "बिक्री"), rs(day.totalSales)), line(t("Cash", "Cash", "नकद"), rs(day.sales.cash)), line("UPI", rs(day.sales.digital)), line(t("On credit", "Udhaar par", "उधार पर"), rs(day.udhaarGiven)),
      line(t("Old udhaar back", "Purana udhaar aaya", "पुराना उधार आया"), rs(splitTotal(day.udhaarBack))), line(t("Went out", "Paisa gaya", "पैसा गया"), rs(out)), ...(countPaise === null ? [] : [line(t("Cash counted", "Galle mein gina", "गल्ले में गिना"), `${rs(countPaise)} (${verdict})`)])].join("\n")), "_blank", "noopener");
  }
  const row = (l: string, v: string, tone = "") => <div className="flex justify-between gap-3 text-sm"><dt className="text-muted">{l}</dt><dd className={`font-medium tabular-nums ${tone}`}>{v}</dd></div>;
  return (
    <Panel>
      <h2 className="mb-3 font-medium">{t("Account of the day", "Din ka hisaab", "दिन का हिसाब")}</h2>
      <dl className="grid gap-2" data-testid="counter-day">{row(t("Sale", "Bikri", "बिक्री"), rs(day.totalSales))}{row(t("Old udhaar came back", "Purana udhaar wapas aaya", "पुराना उधार वापस आया"), rs(splitTotal(day.udhaarBack)), "text-emerald-400")}{row(t("Money that went out", "Paisa gaya", "पैसा गया"), rs(out), "text-red-400")}</dl>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className="grid content-start gap-1.5 text-sm text-muted">{t("Cash in the morning (₹)", "Subah galle mein (₹)", "सुबह गल्ले में (₹)")}<input value={openText} onChange={(e) => setOpening(e.target.value)} inputMode="decimal" className={field} /></label>
        <label className="grid content-start gap-1.5 text-sm text-muted">{t("Cash counted now (₹)", "Abhi gina cash (₹)", "अभी गिना नकद (₹)")}<input value={countText} onChange={(e) => setCounted(e.target.value)} inputMode="decimal" className={field} data-testid="counter-counted" /></label>
      </div>
      <p className="mt-3 flex justify-between gap-3 text-sm"><span>{t("Should be in the till", "Galle mein itna hona chahiye", "गल्ले में इतना होना चाहिए")}</span><b className="tabular-nums" data-testid="counter-expected">{expected === null ? "-" : rs(expected)}</b></p>
      {verdict ? <p className={`mt-1 text-sm ${diff === 0 ? "text-emerald-400" : (diff ?? 0) > 0 ? "text-warning" : "text-red-400"}`}>{verdict}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={busy} className={primary} onClick={() => void close()}>{saved ? t("Save the count again", "Ginti phir se save karo", "गिनती फिर से सेव करें") : t("Close the day", "Din band karo", "दिन बंद करें")}</button><button type="button" className={button} onClick={share}><MessageCircle aria-hidden="true" className="size-4" />{t("Send on WhatsApp", "WhatsApp par bhejo", "WhatsApp पर भेजें")}</button></div>
      {msg ? <p role="status" className="mt-3 text-sm text-muted">{msg}</p> : null}
      {closes.filter((c) => c.date < w.today).length > 0 ? <ul className="mt-4">{closes.filter((c) => c.date < w.today).slice(0, 5).map((c) => <li key={c.date} className="flex justify-between gap-3 border-t border-hairline py-2 text-sm"><span className="text-muted">{dayWord(w.lang, c.date)}</span><span className="tabular-nums">{rs(c.countedPaise)} <span className={c.diffPaise === 0 ? "text-emerald-400" : c.diffPaise > 0 ? "text-warning" : "text-red-400"}>{c.diffPaise === 0 ? "✓" : `${c.diffPaise > 0 ? "+" : "−"}${rs(Math.abs(c.diffPaise))}`}</span></span></li>)}</ul> : null}
    </Panel>
  );
}
