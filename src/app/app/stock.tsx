"use client";

/** Items and their stock, and what was bought (S111). A purchase moves the stock and writes its money, as in the app. */
import { useState } from "react";
import { Plus, X } from "lucide-react";

import { blankPurchaseLine, draftTotals, GST_RATES, parsePurchases, planPurchaseEvent, purchaseNumber, purchaseProblem, PURCHASE_CATEGORY, withPurchased, withUnpurchased, type Purchase, type PurchaseDraft, type PurchaseLine, type PurchaseMode } from "@/lib/app/core/purchase";
import { productKey, type SavedProduct } from "@/lib/app/core/small";
import { isLow, isTracked, qtyOf, withAdjusted } from "@/lib/app/core/stock";
import { unitCode } from "@/lib/app/core/units";
import { categoryId } from "@/lib/app/categories";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { purchaseMonth, readPurchases } from "@/lib/app/purchases";
import { records } from "@/lib/app/safe";
import { newItem, recordId, removeItem, timeOf } from "@/lib/app/writes";
import { dayWord, word } from "@/lib/app/words";
import { button, primary } from "./details";
import { field } from "./entry";
import { Heading, Open, Panel } from "./home";
import { ActionForm, Confirm, partyId, partyName, rs, Sheet, small, Tiles, useSay, useSheet, useWork, type Work } from "./work";

const failed = (w: Work) => word(w.lang, "failed");
const UNITS = ["PCS", "KGS", "GMS", "LTR", "MLT", "PAC", "BOX", "BAG", "DOZ", "BTL", "MTR", "QTL"];
export const productsOf = (raw: unknown): SavedProduct[] => records(raw).filter((p) => typeof p.id === "string" && typeof p.name === "string") as unknown as SavedProduct[];

export function StockPage({ title }: { title: string }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"add" | { edit: SavedProduct } | { move: SavedProduct } | { off: SavedProduct }>(); const [q, setQ] = useState(""); const [lowOnly, setLowOnly] = useState(false);
  const all = productsOf(w.file("products.json")); const low = all.filter(isLow);
  const worth = all.reduce((s, p) => s + Math.round(((qtyOf(p.stock) ?? 0) * (rupeesToPaise(p.cost ?? "") ?? 0)) / 1000), 0);
  const find = q.trim().toLowerCase(); const list = (lowOnly ? low : all).filter((p) => !find || `${p.name} ${p.details ?? ""} ${p.barcode ?? ""}`.toLowerCase().includes(find)).sort((a, b) => a.name.localeCompare(b.name));
  const form = (p: SavedProduct | null) => <ActionForm onDone={close} start={p ? { name: p.name, details: p.details ?? "", unit: p.unit, rate: p.rate ?? "", cost: p.cost ?? "", stock: p.stock ?? "", min: p.minStock ?? "" } : { unit: "PCS" }}
    fields={[{ k: "name", label: t("Item", "Maal ka naam", "माल का नाम"), wide: true }, { k: "details", label: t("Size / type", "Size / kism", "साइज़ / क़िस्म"), optional: true }, { k: "unit", label: t("Unit", "Naap", "नाप"), type: "select", options: [...new Set([...UNITS, ...(p?.unit ? [p.unit] : [])])].map((u) => [u, u] as const) }, { k: "rate", label: t("Selling price (₹)", "Bechne ka daam (₹)", "बेचने का दाम (₹)"), type: "money", optional: true }, { k: "cost", label: t("Cost price (₹)", "Kharid ka daam (₹)", "ख़रीद का दाम (₹)"), type: "money", optional: true }, { k: "stock", label: t("In stock now", "Abhi kitna hai", "अभी कितना है"), type: "number", optional: true }, { k: "min", label: t("Tell me when below", "Itne se kam ho to batao", "इतने से कम हो तो बताएँ"), type: "number", optional: true }]}
    onSave={async (v) => {
      const clean = (k: string) => (v[k] ?? "").replace(/,/g, "").trim(); const name = clean("name"); const details = (v.details ?? "").trim();
      if (["rate", "cost"].some((k) => clean(k) && rupeesToPaise(clean(k)) === null) || ["stock", "min"].some((k) => clean(k) && qtyOf(clean(k)) === null)) return t("Write prices and quantities as numbers.", "Daam aur maal number mein likho.", "दाम और माल संख्या में लिखें।");
      if (all.some((x) => x.id !== p?.id && productKey(x.name, x.details) === productKey(name, details))) return t("This item is already there.", "Ye maal pehle se hai.", "यह माल पहले से है।");
      const id = p?.id ?? `p${recordId()}`; const now = new Date().toISOString();
      const ok = await w.change("products.json", (f) => {
        const l = records(f); const old = l.find((x) => x.id === id); const { stock: _s, minStock: _m, cost: _c, ...kept } = old ?? { kind: "goods", category: "", hsn: "", pricing: "rate", gstRate: "0", customRate: "", uses: 0, taxIn: true };
        const next = { ...kept, id, name, details, unit: unitCode(v.unit ?? "PCS"), rate: clean("rate"), ...(clean("rate") ? { pricing: "rate" } : {}), ...(clean("cost") ? { cost: clean("cost") } : {}), ...(clean("stock") ? { stock: clean("stock") } : {}), ...(clean("min") ? { minStock: clean("min") } : {}), updatedAt: now };
        return old ? l.map((x) => (x.id === id ? next : x)) : [next, ...l];
      });
      return ok ? null : failed(w);
    }} />;
  return (
    <div className="grid gap-4 lg:gap-5">
      <Heading title={title} action={<button type="button" onClick={() => show("add")} className={primary}><Plus aria-hidden="true" className="size-4" />{t("Add item", "Maal jodo", "माल जोड़ें")}</button>} />
      <Tiles list={[[t("Items", "Maal", "माल"), String(all.length)], [t("Running low", "Khatam hone wala", "ख़त्म होने वाला"), String(low.length)], [t("Stock at cost", "Maal ki keemat", "माल की क़ीमत"), rs(worth)]]} />
      <div className="flex gap-2"><input value={q} onChange={(e) => setQ(e.target.value)} aria-label={word(w.lang, "search")} placeholder={word(w.lang, "search")} className={field} /><button type="button" aria-pressed={lowOnly} onClick={() => setLowOnly(!lowOnly)} className={`${button} ${lowOnly ? "!border-primary bg-primary/10" : ""}`}>{t("Low only", "Kam wala", "कम वाला")}</button></div>
      <Panel>{list.length === 0 ? <p className="py-3 text-sm text-muted">{all.length === 0 ? t("No item yet. Add one, or enter a purchase.", "Abhi koi maal nahi. Jodo, ya kharid likho.", "अभी कोई माल नहीं। जोड़ें, या ख़रीद लिखें।") : word(w.lang, "noMatch")}</p> : <ul>{list.slice(0, 300).map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-2 border-t border-hairline py-2.5 text-sm first:border-0"><span className="min-w-0 flex-1 basis-40">{p.name}{p.details ? <span className="text-muted"> {p.details}</span> : null}<span className="block text-xs text-muted">{[p.rate ? `${t("sells at", "bikta hai", "बिकता है")} ₹${p.rate}` : "", p.cost ? `${t("cost", "kharid", "ख़रीद")} ₹${p.cost}` : ""].filter(Boolean).join(" · ")}</span></span>
          <span className={`tabular-nums ${isLow(p) ? "font-medium text-warning" : ""}`}>{isTracked(p) ? `${p.stock} ${p.unit}` : <span className="text-muted">{t("not counted", "gina nahi", "गिना नहीं")}</span>}{isLow(p) ? ` · ${t("low", "kam", "कम")}` : ""}</span>
          <button type="button" onClick={() => show({ move: p })} className={small}>+ / −</button><button type="button" onClick={() => show({ edit: p })} className={small}>{word(w.lang, "edit")}</button><button type="button" onClick={() => show({ off: p })} className={`${small} text-muted`}>{word(w.lang, "removeLoad")}</button></li>
      ))}</ul>}</Panel>
      {sheet === "add" ? <Sheet title={t("Add item", "Maal jodo", "माल जोड़ें")} onClose={close}>{form(null)}</Sheet> : null}
      {sheet && typeof sheet === "object" && "edit" in sheet ? <Sheet title={sheet.edit.name} onClose={close}>{form(sheet.edit)}</Sheet> : null}
      {sheet && typeof sheet === "object" && "move" in sheet ? <Sheet title={sheet.move.name} onClose={close}><ActionForm onDone={close} fields={[{ k: "way", label: t("Stock", "Maal", "माल"), type: "select", options: [["+", t("Came in", "Aaya", "आया")], ["-", t("Went out / spoilt", "Gaya / kharab", "गया / ख़राब")]] }, { k: "qty", label: `${t("How much", "Kitna", "कितना")} (${sheet.move.unit})`, type: "number" }]} below={() => `${t("Now", "Abhi", "अभी")}: ${sheet.move.stock ?? "0"} ${sheet.move.unit}`}
        onSave={async (v) => { const q2 = qtyOf(v.qty); if (!q2) return t("Write how much.", "Kitna likho.", "कितना लिखें।"); return (await w.change("products.json", (f) => withAdjusted(productsOf(f), sheet.move.id, v.way === "-" ? -q2 : q2))) ? null : failed(w); }} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "off" in sheet ? <Sheet title={sheet.off.name} onClose={close}><Confirm text={t("The item and its stock count leave the list. Old bills stay.", "Maal aur uski ginti list se hat jayegi. Purane bill rahenge.", "माल और उसकी गिनती सूची से हट जाएगी। पुराने बिल रहेंगे।")} label={word(w.lang, "removeLoad")} onDone={close} onYes={async () => ((await w.change("products.json", (f) => records(f).filter((x) => x.id !== sheet.off.id))) ? null : failed(w))} /></Sheet> : null}
    </div>
  );
}

function PurchaseForm({ onDone }: { onDone: () => void }) {
  const w = useWork(); const t = useSay(); const products = productsOf(w.file("products.json"));
  const [byItem, setByItem] = useState(true); const [lines, setLines] = useState<PurchaseLine[]>([blankPurchaseLine()]);
  const set = (i: number, p: Partial<PurchaseLine>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const label = "grid min-w-0 gap-1 text-xs text-muted";
  const draft = (v: Record<string, string>, supplierId: string): PurchaseDraft => ({ date: v.date ?? w.today, supplierId, supplierName: partyName(w, v.supplier ?? ""), billNumber: v.bill ?? "", supplierGstin: v.gstin ?? "", lines, mode: (v.mode ?? "cash") as PurchaseMode, accountId: v.account ?? "", ...(byItem ? {} : { amountOnly: v.amount ?? "" }) });
  return (
    <>
      <div className="mb-3 grid grid-cols-2 gap-2"><button type="button" aria-pressed={byItem} onClick={() => setByItem(true)} className={`${button} ${byItem ? "!border-primary bg-primary/10" : ""}`}>{t("By items", "Maal likhkar", "माल लिखकर")}</button><button type="button" aria-pressed={!byItem} onClick={() => setByItem(false)} className={`${button} ${byItem ? "" : "!border-primary bg-primary/10"}`}>{t("Amount only", "Sirf paisa", "सिर्फ़ पैसा")}</button></div>
      {byItem ? <div className="mb-3 grid gap-2">{lines.map((l, i) => (
        <div key={i} className="grid grid-cols-2 gap-2 rounded-xl border border-hairline-strong p-3 sm:grid-cols-6">
          <label className={`${label} col-span-2`}>{t("Item", "Maal", "माल")}<input value={l.name} list="aqvik-items" onChange={(e) => { const p = products.find((x) => x.name === e.target.value); set(i, { name: e.target.value, ...(p ? { unit: p.unit || l.unit, details: p.details, rate: l.rate || p.cost || "", gstRate: Number(p.costGst) || l.gstRate } : { details: undefined }) }); }} maxLength={80} className={field} /></label>
          <label className={label}>{t("Quantity", "Kitna", "कितना")}<input value={l.quantity} onChange={(e) => set(i, { quantity: e.target.value })} inputMode="decimal" className={field} /></label>
          <label className={label}>{t("Unit", "Naap", "नाप")}<select value={l.unit} onChange={(e) => set(i, { unit: e.target.value })} className={field}>{[...new Set([...UNITS, l.unit])].map((u) => <option key={u}>{u}</option>)}</select></label>
          <label className={label}>{t("Rate (₹)", "Rate (₹)", "रेट (₹)")}<input value={l.rate} onChange={(e) => set(i, { rate: e.target.value })} inputMode="decimal" className={field} /></label>
          <label className={label}>GST %<select value={l.gstRate} onChange={(e) => set(i, { gstRate: Number(e.target.value) })} className={field}>{GST_RATES.map((g) => <option key={g} value={g}>{g}</option>)}</select></label>
          {lines.length > 1 ? <button type="button" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="col-span-2 flex min-h-9 items-center gap-1 text-xs text-muted sm:col-span-6"><X aria-hidden="true" className="size-3.5" />{word(w.lang, "removeLoad")}</button> : null}
        </div>
      ))}<datalist id="aqvik-items">{products.slice(0, 500).map((p) => <option key={p.id} value={p.name} />)}</datalist><button type="button" onClick={() => setLines([...lines, blankPurchaseLine()])} className={small}>{t("+ Another item", "+ Ek aur maal", "+ एक और माल")}</button></div> : null}
      <ActionForm onDone={onDone} start={{ date: w.today }} label={t("Save purchase", "Kharid save karo", "ख़रीद सेव करें")}
        fields={[...(byItem ? [] : [{ k: "amount", label: t("Bill amount (₹)", "Bill ka paisa (₹)", "बिल का पैसा (₹)"), type: "money" as const }]), { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today }, { k: "mode", label: t("Paid by", "Paisa kaise", "पैसा कैसे"), type: "select", options: [["cash", t("Cash", "Cash", "नकद")], ["upi", t("UPI / bank", "UPI / bank", "यूपीआई / बैंक")], ["udhaar", t("On udhaar", "Udhaar", "उधार")], ["none", t("Only stock, no money", "Sirf maal, paisa nahi", "सिर्फ़ माल, पैसा नहीं")]] }, { k: "account", label: word(w.lang, "account"), type: "account", show: (v) => v.mode === "cash" || v.mode === "upi" }, { k: "supplier", label: word(w.lang, "supplier"), type: "party", kind: "supplier", optional: true }, { k: "bill", label: t("Supplier's bill no.", "Supplier ka bill number", "सप्लायर का बिल नंबर"), optional: true }, { k: "gstin", label: t("Supplier's GSTIN", "Supplier ka GSTIN", "सप्लायर का GSTIN"), optional: true }]}
        below={(v) => { const x = draftTotals(draft(v, "x")); return x.totalPaise > 0 ? <>{word(w.lang, "total")} <b className="text-foreground">{formatRupees(x.totalPaise)}</b>{x.gstPaise > 0 ? ` (GST ${formatRupees(x.gstPaise)})` : ""}</> : null; }}
        onSave={async (v) => {
          const problem = purchaseProblem(draft(v, v.supplier ?? ""));
          if (problem) return { amount: word(w.lang, "pAmount"), supplier: t("Choose the supplier.", "Supplier chuno.", "सप्लायर चुनें।"), lines: t("Write what was bought.", "Kya kharida likho.", "क्या ख़रीदा लिखें।"), line: t("Each item needs a name, quantity and rate.", "Har maal ka naam, kitna aur rate likho.", "हर माल का नाम, मात्रा और रेट लिखें।"), account: word(w.lang, "pAccount"), date: t("Choose the date.", "Tareekh chuno.", "तारीख चुनें।") }[problem];
          const supplier = await partyId(w, v.supplier ?? "", "supplier"); if (supplier === null) return failed(w);
          const d = draft(v, supplier); const now = new Date().toISOString(); const kept = byItem ? lines.filter((l) => l.name.trim() !== "") : []; const id = recordId(); const eventId = crypto.randomUUID(); let made: Purchase | null = null;
          // The record first: it holds its number and its entry's id, so whatever follows can be found again.
          const ok = await w.change("purchases.json", (f) => {
            const file = (f && typeof f === "object" ? f : {}) as { nextSeq?: unknown; items?: unknown }; const seq = Math.max(1, Math.floor(Number(file.nextSeq) || 1));
            made = { id, number: purchaseNumber(seq), date: d.date, supplierId: supplier, supplierName: d.supplierName.trim(), billNumber: d.billNumber.trim(), supplierGstin: d.supplierGstin.trim().toUpperCase(), lines: kept, mode: d.mode, ...draftTotals(d), ...(d.mode === "none" ? {} : { eventId }), createdAt: now, updatedAt: now };
            return { ...file, nextSeq: seq + 1, items: [...(Array.isArray(file.items) ? file.items : []), made] };
          });
          const purchase = made as Purchase | null; if (!ok || !purchase) return failed(w);
          const plan = planPurchaseEvent(d, purchase);
          if (plan && !(await w.push([newItem({ id: eventId, ...plan, ...(plan.type === "expense" ? { categoryId: categoryId("expense", PURCHASE_CATEGORY) } : {}) }, { profile: w.profile, id: eventId, at: timeOf(d.date, w.today, now), now })]))) {
            await w.change("purchases.json", (f) => ({ ...((f as object) ?? {}), items: records((f as { items?: unknown } | null)?.items).filter((x) => x.id !== id) }));
            return failed(w);
          }
          if (kept.length > 0 && !(await w.change("products.json", (f) => withPurchased(productsOf(f), kept)))) return t("The purchase is saved, but the stock did not change. Correct it on the stock page.", "Kharid save hui, par stock nahi badla. Stock wale panne par theek karo.", "ख़रीद सेव हुई, पर स्टॉक नहीं बदला। स्टॉक वाले पन्ने पर ठीक करें।");
          return null;
        }} />
    </>
  );
}
export function PurchasesPage({ title }: { title: string }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"add" | { off: Purchase }>();
  const rows = readPurchases(w.file("purchases.json")); const m = purchaseMonth(rows, w.today.slice(0, 7)); const full = parsePurchases((w.file("purchases.json") as { items?: unknown } | null)?.items);
  async function remove(p: Purchase): Promise<string | null> {
    const now = new Date().toISOString();
    if (p.eventId) {
      const entry = w.entries.find((e) => e.id === p.eventId);
      if (!entry) return t("Delete this purchase in the app.", "Ye kharid app se hatao.", "यह ख़रीद ऐप से हटाएँ।");
      if (!(await w.push([removeItem(entry, now)]))) return failed(w);
    }
    if (!(await w.change("purchases.json", (f) => ({ ...((f as object) ?? {}), items: records((f as { items?: unknown } | null)?.items).filter((x) => x.id !== p.id) })))) return failed(w);
    return p.lines.length === 0 || (await w.change("products.json", (f) => withUnpurchased(productsOf(f), p.lines))) ? null : failed(w);
  }
  return (
    <div className="grid gap-4 lg:gap-5">
      <Heading title={title} action={<button type="button" onClick={() => show("add")} className={primary}><Plus aria-hidden="true" className="size-4" />{t("New purchase", "Kharid likho", "ख़रीद लिखें")}</button>} />
      <Tiles list={[[t("Bought this month", "Is mahine kharida", "इस महीने ख़रीदा"), rs(m.totalPaise)], [t("GST you can claim", "GST wapas milega", "GST वापस मिलेगा"), rs(m.claimableGstPaise)], [t("Bought on udhaar", "Udhaar par kharida", "उधार पर ख़रीदा"), rs(m.udhaarPaise)]]} />
      <Panel>{rows.length === 0 ? <p className="py-3 text-sm text-muted">{t("No purchase yet.", "Abhi koi kharid nahi.", "अभी कोई ख़रीद नहीं।")}</p> : <ul>{rows.slice(0, 300).map((r) => {
        const p = full.find((x) => x.id === r.id);
        return <li key={r.id} className="border-t border-hairline first:border-0"><details>
          <summary className="flex min-h-14 cursor-pointer items-center gap-3 py-2.5 text-sm"><span className="min-w-0 flex-1"><span className="block truncate">{r.supplierName || r.number}</span><span className="block text-xs text-muted">{[r.number, dayWord(w.lang, r.date), r.billNumber ? `Bill ${r.billNumber}` : "", r.mode === "udhaar" ? t("on udhaar", "udhaar par", "उधार पर") : ""].filter(Boolean).join(" · ")}</span></span><span className="shrink-0 tabular-nums">{formatRupees(r.totalPaise)}</span></summary>
          <div className="mb-3 rounded-xl bg-white/[0.03] p-3 text-sm">{r.items.length === 0 ? <p className="text-muted">{t("Written by its amount only.", "Sirf paisa likha hai.", "सिर्फ़ पैसा लिखा है।")}</p> : <ul>{r.items.map((x, i) => <li key={i} className="flex justify-between gap-3 py-1"><span className="min-w-0 [overflow-wrap:anywhere]">{x.name}</span><span className="shrink-0 tabular-nums text-muted">{x.quantity} {x.unit} × ₹{x.rate}{x.gst ? ` + ${x.gst}%` : ""}</span></li>)}</ul>}
            <p className="mt-2 border-t border-hairline pt-2 text-muted">GST {formatRupees(r.gstPaise)}{r.supplierGstin ? ` · ${r.supplierGstin}` : ""}{p?.supplierId ? <> · <Open kind="person" id={p.supplierId}>{t("Supplier's account", "Supplier ka khata", "सप्लायर का खाता")}</Open></> : null}</p>
            {p ? <button type="button" onClick={() => show({ off: p })} className={`${small} mt-2 text-muted`}>{t("Delete purchase", "Kharid hatao", "ख़रीद हटाएँ")}</button> : null}</div>
        </details></li>;
      })}</ul>}</Panel>
      {sheet === "add" ? <Sheet title={t("New purchase", "Kharid likho", "ख़रीद लिखें")} onClose={close} wide><PurchaseForm onDone={close} /></Sheet> : null}
      {sheet && typeof sheet === "object" ? <Sheet title={sheet.off.number} onClose={close}><Confirm text={t("Its money entry goes and its items leave the stock.", "Paise ki entry hat jayegi aur maal stock se kam hoga.", "पैसे की एंट्री हट जाएगी और माल स्टॉक से कम होगा।")} label={t("Delete purchase", "Kharid hatao", "ख़रीद हटाएँ")} onYes={() => remove(sheet.off)} onDone={close} /></Sheet> : null}
    </div>
  );
}
