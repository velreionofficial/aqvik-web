"use client";

/**
 * A dairy besides its round (S146): the animals and what was done for each,
 * fodder and other costs, the milk that came and what is left of it, the
 * month, and one buyer's whole account. The rules are the app's
 * (lib/app/core/farm.ts is its farm.ts), and so are the files, so what is
 * written here is on the phone and what is written there is here.
 */
import { useState } from "react";
import { MessageCircle, Plus, Printer } from "lucide-react";

import { bookHtml } from "@/lib/app/books";
import { categoryId, categoryName } from "@/lib/app/categories";
import { averageFatX10, fatText, khataOf, lastBilledDay, litresText, mlOf, monthsBetween, roster, totalsOf, type DairyBill, type DairyEntry, type DairyMember, type MilkKind, type Shift } from "@/lib/app/core/dairy";
import { accountOf, afterCare, animalYields, ANIMAL_CATEGORY, ANIMAL_STATES, ANIMAL_TAG, CARE_KINDS, dues, FEED_CATEGORY, FEED_KINDS, FEED_TAG, herdOf, here, ITEM_TAG, itemPaise, itemQty, milkLeft, monthBook, monthLast, newNames, PRODUCT_IDS, READY_UNIT, VET_CATEGORY, yieldFrom, type Animal, type AnimalState, type Care, type FarmFile, type FeedKind, type KhataRow, type Product, type ProductUnit, type ReadyProduct, type Yield } from "@/lib/app/core/farm";
import { addDays } from "@/lib/app/core/small";
import { whatsappUrl, type OParty } from "@/lib/app/overview";
import { formatRupees, rupeesToPaise } from "@/lib/app/profiles";
import { dayWord, monthWord, word } from "@/lib/app/words";
import { recordId, removeItem, tagText, type Planned } from "@/lib/app/writes";
import { button, primary } from "./details";
import { useTogether } from "./driver";
import { field } from "./entry";
import { Heading, Panel } from "./home";
import { ActionForm, Confirm, partyId, rs, Sheet, small, Tiles, useSay, useSheet, useWork, type Field, type Say, type Work } from "./work";

const FARM = "dairy-farm.json"; const yieldFile = (month: string) => `dairy-yield-${month}.json`;
const list = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]).filter((y) => y && typeof y === "object") : []);
const farmOf = (raw: unknown): FarmFile => { const f = (raw && typeof raw === "object" ? raw : {}) as Partial<FarmFile>; return { animals: list<Animal>(f.animals).filter((a) => typeof a.id === "string" && typeof a.name === "string"), care: list<Care>(f.care), products: list<Product>(f.products) }; };
const changeFarm = (w: Work, f: (x: FarmFile) => Partial<FarmFile>) => w.change(FARM, (raw) => { const x = farmOf(raw); return { ...((raw as object) ?? {}), ...x, ...f(x) }; });
const yieldsOf = (w: Work, month: string): Yield[] => list<Yield>(w.file(yieldFile(month))).filter((y) => typeof y.ml === "number" && typeof y.date === "string");
const milkOf = (w: Work, month: string): DairyEntry[] => list<DairyEntry>(w.file(`dairy-${month}.json`)).filter((e) => typeof e.ml === "number" && typeof e.date === "string");
const membersOf = (w: Work): { members: DairyMember[]; bills: DairyBill[] } => { const f = (w.file("dairy-members.json") ?? {}) as { members?: unknown; bills?: unknown }; return { members: list<DairyMember>(f.members).filter((m) => typeof m.partyId === "string"), bills: list<DairyBill>(f.bills) }; };
const unitOf = (members: readonly DairyMember[]): "kg" | "litre" => (members.filter((m) => m.unit === "kg").length * 2 > members.length ? "kg" : "litre");
const qty = (ml: number, unit: "kg" | "litre") => `${litresText(Math.abs(ml))} ${unit === "kg" ? "kg" : "L"}`;
const mixed = (x: { ml: number; grams?: number }) => { const g = x.grams ?? 0; return [x.ml - g > 0 || g === 0 ? qty(x.ml - g, "litre") : "", g > 0 ? qty(g, "kg") : ""].filter(Boolean).join(" + "); };

type W3 = readonly [string, string, string];
const MILK: Record<MilkKind, W3> = { cow: ["Cow", "Gaay", "गाय"], buffalo: ["Buffalo", "Bhains", "भैंस"] };
const STATE: Record<AnimalState, W3> = { milking: ["Gives milk", "Doodh deti hai", "दूध देती है"], dry: ["Dry", "Sukhi hai", "सूखी है"], young: ["Calf or heifer", "Bachhi hai", "बछिया या पाड़ी"] };
const CARE: Record<Care["kind"], W3> = { ill: ["Ill / medicine", "Bimaar / dawai", "बीमार / दवाई"], vaccine: ["Vaccine", "Teeka", "टीका"], served: ["Served (AI / bull)", "Gabhin karwayi", "गाभिन करवाई"], calved: ["Calved", "Bachha diya", "बच्चा दिया"], dry: ["Milk stopped", "Doodh band hua", "दूध बंद हुआ"], other: ["Something else", "Kuch aur", "कुछ और"], bought: ["Bought it", "Khareedi thi", "ख़रीदी थी"], sold: ["Sold it", "Bech di", "बेच दी"], died: ["It died", "Nahi rahi", "नहीं रही"] };
const FEED: Record<FeedKind, W3> = {
  bhusa: ["Straw - bhusa", "Bhusa", "भूसा"],
  green: ["Green fodder", "Hara chara", "हरा चारा"],
  silage: ["Silage", "Silage (achar chara)", "साइलेज"],
  bran: ["Wheat bran - chokar", "Chokar", "चोकर"],
  ricebran: ["Rice bran", "Dhan ka kunda", "धान का कुंडा"],
  barley: ["Barley flour - jau atta", "Jau ka atta", "जौ का आटा"],
  maize: ["Maize flour - makai atta", "Makai ka atta", "मकई का आटा"],
  grain: ["Crushed grain - daliya", "Daliya, makai darra", "दलिया, मकई दर्रा"],
  chuni: ["Gram husk - chana chuni", "Chana chuni, churi", "चना चूनी"],
  dalchuni: ["Pulse husk - dal chuni", "Dal ki chuni", "दाल की चूनी"],
  cake: ["Oil cake - khalli", "Khalli (koi bhi)", "खल्ली (कोई भी)"],
  mustard: ["Mustard cake - sarson khalli", "Sarson khalli", "सरसों खल्ली"],
  cotton: ["Cottonseed - binola khalli", "Binola, kapas khalli", "बिनौला, कपास खल्ली"],
  linseed: ["Linseed cake - tisi khalli", "Tisi (alsi) khalli", "तीसी (अलसी) खल्ली"],
  groundnut: ["Groundnut cake", "Moongfali khalli", "मूँगफली खल्ली"],
  soya: ["Soybean meal", "Soyabean khalli", "सोयाबीन खल्ली"],
  kapila: ["Kapila cattle feed", "Kapila pashu aahar", "कपिला पशु आहार"],
  feed: ["Other ready feed - pashu aahar", "Dana, pashu aahar (aur company)", "दाना, पशु आहार (और कंपनी)"],
  mineral: ["Mineral mixture", "Mineral mixture", "मिनरल मिक्सचर"],
  calcium: ["Calcium & tonic", "Calcium, tonic", "कैल्शियम, टॉनिक"],
  salt: ["Cattle salt - namak", "Namak", "नमक"],
  gur: ["Jaggery - gur", "Gud", "गुड़"],
  power: ["Electricity", "Bijli", "बिजली"],
  other: ["Other", "Aur", "और"],
};
const ITEM: Record<ReadyProduct, W3> = { milk: ["Extra milk", "Extra doodh", "एक्स्ट्रा दूध"], ghee: ["Ghee", "Ghee", "घी"], paneer: ["Paneer", "Paneer", "पनीर"], curd: ["Curd", "Dahi", "दही"], khoya: ["Khoya", "Khoya", "खोया"], butter: ["Butter", "Makkhan", "मक्खन"], chhachh: ["Buttermilk", "Chhachh", "छाछ"] };
const UNIT: Record<ProductUnit, W3> = { kg: ["kg", "kg", "किलो"], litre: ["litre", "litre", "लीटर"], piece: ["piece", "piece", "पीस"] };
const of = (t: Say, x: W3) => t(...x);
const options = <K extends string>(t: Say, keys: readonly K[], words: Record<K, W3>) => keys.map((k) => [k, of(t, words[k])] as const);
const Line = ({ label, value, strong, tone = "" }: { label: string; value: string; strong?: boolean; tone?: string }) => <div className={`flex justify-between gap-3 border-t border-hairline py-2 text-sm first:border-0 ${strong ? "font-semibold" : ""}`}><dt className={strong ? "" : "text-muted"}>{label}</dt><dd className={`text-right tabular-nums ${tone}`}>{value}</dd></div>;

/* ================ animals and fodder ================ */
export function HerdPage({ title }: { title: string }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"add" | "cost" | { animal: string }>();
  const farm = farmOf(w.file(FARM)); const h = herdOf(farm.animals); const coming = dues(farm, w.today, 30);
  const sorted = [...farm.animals].sort((a, b) => Number(here(b)) - Number(here(a)) || b.kind.localeCompare(a.kind) || a.name.localeCompare(b.name, undefined, { numeric: true }));
  const open = sheet && typeof sheet === "object" ? farm.animals.find((a) => a.id === sheet.animal) : undefined;
  return (
    <div className="grid gap-4 lg:gap-5">
      <Heading title={title} action={<span className="flex flex-wrap gap-2"><button type="button" onClick={() => show("cost")} className={button}>{t("Write fodder or a cost", "Chara ya kharcha likho", "चारा या ख़र्च लिखें")}</button><button type="button" onClick={() => show("add")} className={primary}><Plus aria-hidden="true" className="size-4" />{t("Add a cow or buffalo", "Gaay ya bhains jodo", "गाय या भैंस जोड़ें")}</button></span>} />
      {h.cow + h.buffalo > 0 ? <Tiles list={[[of(t, MILK.cow), String(h.cow)], [of(t, MILK.buffalo), String(h.buffalo)], [of(t, STATE.milking), String(h.milking)], [t("Carrying", "Gabhin", "गाभिन"), String(h.carrying)]]} /> : null}
      {coming.length > 0 ? <Panel title={t("Coming up", "Aage kya hai", "आगे क्या है")}><ul>{coming.map((d) => <li key={`${d.animal.id}${d.what}${d.on}${d.note}`} className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline py-2 text-sm first:border-0"><button type="button" onClick={() => show({ animal: d.animal.id })} className="min-h-10 text-left underline-offset-4 hover:underline">{d.what === "calving" ? t(`${d.animal.name} may calve`, `${d.animal.name} ka bachha hone wala hai`, `${d.animal.name} का बच्चा होने वाला है`) : `${d.animal.name}: ${d.note || of(t, CARE.vaccine)}`}</button><span className={d.days < 0 ? "text-red-400" : "text-warning"}>{dayWord(w.lang, d.on)}{d.days < 0 ? ` · ${-d.days} ${t("days over", "din zyada ho gaye", "दिन ज़्यादा हो गए")}` : ` · ${d.days} ${t("days", "din baad", "दिन बाद")}`}</span></li>)}</ul></Panel> : null}
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5">
        <Panel title={`${t("Animals", "Pashu", "पशु")} (${farm.animals.filter(here).length})`}>
          {sorted.length === 0 ? <p className="py-3 text-sm text-muted">{t("None yet. Six cows can be added at once; names can come later.", "Abhi koi nahi. Chhe gaay ek saath jod sakte ho; naam baad mein.", "अभी कोई नहीं। छह गाय एक साथ जोड़ सकते हैं; नाम बाद में।")}</p>
            : <ul>{sorted.map((a) => <li key={a.id} className="border-t border-hairline first:border-0"><button type="button" onClick={() => show({ animal: a.id })} className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left text-sm"><span className={`min-w-0 ${a.gone ? "text-muted" : ""}`}>{a.name}{a.tag ? ` · ${a.tag}` : ""}<span className="block text-xs text-muted">{a.gone ? `${of(t, CARE[a.gone.how])} · ${dayWord(w.lang, a.gone.on)}` : [of(t, MILK[a.kind]), of(t, STATE[a.state]), a.servedOn ? t("carrying", "gabhin", "गाभिन") : ""].filter(Boolean).join(" · ")}</span></span><span aria-hidden="true" className="text-muted">›</span></button></li>)}</ul>}
        </Panel>
        <MonthPanel />
      </div>
      {sheet === "add" ? <Sheet title={t("Add a cow or buffalo", "Gaay ya bhains jodo", "गाय या भैंस जोड़ें")} onClose={close}><AddAnimals animals={farm.animals} onDone={close} /></Sheet> : null}
      {sheet === "cost" ? <Sheet title={t("Write fodder or a cost", "Chara ya kharcha likho", "चारा या ख़र्च लिखें")} onClose={close}><CostForm onDone={close} /></Sheet> : null}
      {open ? <Sheet title={open.name} onClose={close} wide><AnimalCard animal={open} care={farm.care.filter((c) => c.animalId === open.id)} onGone={close} /></Sheet> : null}
    </div>
  );
}

function AddAnimals({ animals, onDone }: { animals: readonly Animal[]; onDone: () => void }) {
  const w = useWork(); const t = useSay();
  return <ActionForm onDone={onDone} start={{ kind: "cow", count: "1", state: "milking" }} fields={[
    { k: "kind", label: t("Which", "Kaun si", "कौन सी"), type: "select", options: options(t, ["cow", "buffalo"] as const, MILK) }, { k: "count", label: t("How many?", "Kitni?", "कितनी?"), type: "number" },
    { k: "name", label: t("Name", "Naam", "नाम"), optional: true, wide: true, show: (v) => v.count === "1", hint: t("Say Gauri. Empty: it gets a number.", "Jaise Gauri. Khali chhodo to number milega.", "जैसे गौरी। ख़ाली छोड़ें तो नंबर मिलेगा।") }, { k: "state", label: t("How is it now?", "Abhi kaisi hai?", "अभी कैसी है?"), type: "select", wide: true, options: options(t, ANIMAL_STATES, STATE) }]}
    onSave={async (v) => {
      const n = /^\d{1,3}$/.test((v.count ?? "").trim()) ? Number(v.count) : 0; const kind = v.kind === "buffalo" ? "buffalo" : "cow";
      if (n < 1 || n > 200) return t("Write a number from 1 to 200.", "1 se 200 tak number likho.", "1 से 200 तक संख्या लिखें।");
      const names = n === 1 && v.name?.trim() ? [v.name.trim().slice(0, 30)] : newNames(animals, of(t, MILK[kind]), n);
      const fresh = names.map((name): Animal => ({ id: recordId(), name, kind, state: (v.state as AnimalState) || "milking" }));
      return (await changeFarm(w, (f) => ({ animals: [...f.animals, ...fresh] }))) ? null : word(w.lang, "failed");
    }} />;
}

function CostForm({ onDone }: { onDone: () => void }) {
  const w = useWork(); const t = useSay(); const send = useTogether();
  return <ActionForm onDone={onDone} start={{ kind: "bhusa", how: "paid", date: w.today }} fields={[
    { k: "kind", label: t("What", "Kya", "क्या"), type: "select", options: options(t, FEED_KINDS, FEED) }, { k: "amount", label: t("How much (₹)", "Kitna (₹)", "कितना (₹)"), type: "money" },
    { k: "detail", label: t("How much came (say 10 quintal, 2 bags)", "Kitna aaya (jaise 10 quintal, 2 bori)", "कितना आया (जैसे 10 क्विंटल, 2 बोरी)"), optional: true, wide: true },
    { k: "how", label: t("Paid or on udhaar", "Diya ya udhaar", "दिया या उधार"), type: "select", options: [["paid", t("Paid", "Paisa diya", "पैसा दिया")], ["credit", t("On udhaar", "Udhaar", "उधार")]] }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today },
    { k: "account", label: word(w.lang, "account"), type: "account", wide: true, show: (v) => v.how !== "credit" }, { k: "shop", label: t("Whose udhaar?", "Kiska udhaar?", "किसका उधार?"), type: "party", kind: "supplier", show: (v) => v.how === "credit" }]}
    below={() => t("For all the animals together. Medicine for one goes on that animal.", "Sabhi pashuon ka ek saath. Kisi ek ki dawai uske apne naam par likho.", "सभी पशुओं का एक साथ। किसी एक की दवाई उसके अपने नाम पर लिखें।")}
    onSave={async (v) => {
      const amount = rupeesToPaise(v.amount ?? ""); if (!amount) return word(w.lang, "pAmount"); const kind = (v.kind as FeedKind) || "other";
      const shop = v.how === "credit" ? await partyId(w, v.shop ?? "", "supplier") : ""; if (v.how === "credit" && !shop) return word(w.lang, "failed");
      const plan: Planned = { type: shop ? "borrow" : "expense", amount, ...(shop ? { borrowLendId: shop } : { accountId: v.account ?? "" }), categoryId: categoryId("expense", FEED_CATEGORY[kind]), note: [of(t, FEED[kind]), (v.detail ?? "").trim()].filter(Boolean).join(" · "), tags: ["book:shop", `${FEED_TAG}${kind}`] };
      return (await send([plan], v.date ?? w.today)) ? null : word(w.lang, "failed");
    }} />;
}

const COSTS: ReadonlySet<Care["kind"]> = new Set(["ill", "vaccine", "served", "other", "bought", "sold"]);
function AnimalCard({ animal: a, care, onGone }: { animal: Animal; care: Care[]; onGone: () => void }) {
  const w = useWork(); const t = useSay(); const send = useTogether(); const [doing, setDoing] = useState<Care["kind"] | "edit" | "remove" | { drop: Care } | null>(null);
  const spent = care.filter((c) => c.kind !== "bought" && c.kind !== "sold").reduce((s, c) => s + c.amountPaise, 0); const kinds: Array<Care["kind"]> = [...CARE_KINDS, ...(care.some((c) => c.kind === "bought") ? [] : ["bought" as const]), "sold", "died"];
  const gave = animalYields([w.today.slice(0, 7), addDays(`${w.today.slice(0, 7)}-01`, -1).slice(0, 7)].flatMap((m) => yieldsOf(w, m))).find((y) => y.id === a.id); const unit = unitOf(membersOf(w).members);
  const done = () => setDoing(null); const kind = typeof doing === "string" && doing !== "edit" && doing !== "remove" ? doing : null;
  const fields: Field[] = kind ? [{ k: "date", label: t("Which day", "Kis din", "किस दिन"), type: "date", max: w.today, wide: !COSTS.has(kind) },
    ...(COSTS.has(kind) ? [{ k: "amount", label: kind === "sold" ? t("Sold for (₹)", "Kitne mein biki (₹)", "कितने में बिकी (₹)") : kind === "bought" ? t("Bought for (₹)", "Kitne mein khareedi (₹)", "कितने में ख़रीदी (₹)") : t("What it cost (₹)", "Kitna laga (₹)", "कितना लगा (₹)"), type: "money" as const, optional: true }] : []),
    ...(kind === "calved" || kind === "dry" || kind === "died" ? [] : [{ k: "note", label: kind === "ill" ? t("What happened, which medicine", "Kya hua, kaun si dawai", "क्या हुआ, कौन सी दवाई") : kind === "vaccine" ? t("Which vaccine (say FMD)", "Kaun sa teeka (jaise FMD)", "कौन सा टीका (जैसे FMD)") : t("Note", "Note", "नोट"), optional: true, wide: true }]),
    { k: "account", label: word(w.lang, "account"), type: "account", wide: true, show: (v) => (rupeesToPaise(v.amount ?? "") ?? 0) > 0 },
    ...(kind === "vaccine" || kind === "ill" ? [{ k: "nextOn", label: t("When again? (if needed)", "Phir kab? (zaroorat ho to)", "फिर कब? (ज़रूरत हो तो)"), type: "date" as const, min: w.today, optional: true, wide: true }] : [])] : [];
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted">{[of(t, MILK[a.kind]), a.gone ? `${of(t, CARE[a.gone.how])} ${dayWord(w.lang, a.gone.on)}` : of(t, STATE[a.state]), a.tag ? `${t("ear tag", "kaan ka number", "कान का नंबर")} ${a.tag}` : "", a.servedOn && !a.gone ? `${t("carrying since", "gabhin", "गाभिन")} ${dayWord(w.lang, a.servedOn)}` : "", a.calvedOn ? `${t("calved", "bachha diya", "बच्चा दिया")} ${dayWord(w.lang, a.calvedOn)}` : "", spent > 0 ? `${t("medicine and doctor", "dawai aur doctor", "दवाई और डॉक्टर")} ${formatRupees(spent)}` : "", gave ? `${t("milk these two months", "in do mahino ka doodh", "इन दो महीनों का दूध")} ${qty(gave.ml, unit)} (${gave.days} ${t("days", "din", "दिन")})` : ""].filter(Boolean).join(" · ")}</p>
      {!a.gone && doing === null ? <>
        <div><p className="mb-2 text-sm font-medium">{t("What was done?", "Kya hua ya kya kiya?", "क्या हुआ या क्या किया?")}</p><div className="flex flex-wrap gap-2">{kinds.map((k) => <button key={k} type="button" onClick={() => setDoing(k)} className={small}>{of(t, CARE[k])}</button>)}</div></div>
        <label className="grid max-w-xs gap-1.5 text-sm text-muted">{t("How is it now?", "Abhi kaisi hai?", "अभी कैसी है?")}<select value={a.state} className={field} onChange={(e) => { const state = e.target.value as AnimalState; void changeFarm(w, (f) => ({ animals: f.animals.map((x) => (x.id === a.id ? { ...x, state } : x)) })).then((ok) => { if (ok) w.reload(); }); }}>{ANIMAL_STATES.map((s) => <option key={s} value={s}>{of(t, STATE[s])}</option>)}</select></label></> : null}
      {kind ? <div className="rounded-xl border border-hairline-strong p-3"><p className="mb-3 text-sm font-medium">{of(t, CARE[kind])}</p><ActionForm key={kind} fields={fields} start={{ date: w.today }} onDone={done} onSave={async (v) => {
        const amountPaise = (v.amount ?? "").trim() ? rupeesToPaise(v.amount ?? "") ?? -1 : 0; if (amountPaise < 0) return word(w.lang, "pAmount"); const date = v.date || w.today; let eventId = "";
        const note = (v.note ?? "").trim();
        if (amountPaise > 0) {
          const plan: Planned = { type: kind === "sold" ? "income" : "expense", amount: amountPaise, accountId: v.account ?? "", categoryId: kind === "sold" ? categoryId("income", "Dairy") : categoryId("expense", kind === "bought" ? ANIMAL_CATEGORY : VET_CATEGORY), note: [a.name, of(t, CARE[kind]), note].filter(Boolean).join(" · "), tags: ["book:shop", `${ANIMAL_TAG}${a.id}`] };
          const ids = await send([plan], date); if (!ids?.[0]) return word(w.lang, "failed"); eventId = ids[0];
        }
        const row: Care = { id: recordId(), animalId: a.id, date, kind, note, amountPaise, ...(eventId ? { eventId } : {}), ...(v.nextOn ? { nextOn: v.nextOn } : {}) };
        return (await changeFarm(w, (f) => ({ animals: f.animals.map((x) => (x.id === a.id ? afterCare(x, row) : x)), care: [...f.care.filter((c) => !eventId || c.eventId !== eventId), row] }))) ? null : word(w.lang, "failed");
      }} /><button type="button" onClick={done} className={`${small} mt-2 w-full text-muted`}>{word(w.lang, "close")}</button></div> : null}
      <div><p className="mb-1 text-sm font-medium">{t("What was done till now", "Ab tak kya hua", "अब तक क्या हुआ")}</p>{care.length === 0 ? <p className="text-sm text-muted">{t("Nothing is written yet.", "Abhi kuch nahi likha.", "अभी कुछ नहीं लिखा।")}</p> : <ul>{[...care].sort((x, y) => y.date.localeCompare(x.date)).map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline py-2 text-sm first:border-0"><span className="min-w-0 flex-1 basis-40">{[of(t, CARE[c.kind] ?? CARE.other), c.note].filter(Boolean).join(" · ")}<span className="block text-xs text-muted">{dayWord(w.lang, c.date)}{c.nextOn ? ` · ${t("again on", "phir", "फिर")} ${dayWord(w.lang, c.nextOn)}` : ""}</span></span>{c.amountPaise > 0 ? <span className="tabular-nums">{formatRupees(c.amountPaise)}</span> : null}<button type="button" onClick={() => setDoing({ drop: c })} className={`${small} text-muted`}>{t("Remove", "Hatao", "हटाएँ")}</button></li>)}</ul>}</div>
      {doing && typeof doing === "object" ? <Confirm label={t("Remove", "Hatao", "हटाएँ")} onDone={done} text={doing.drop.amountPaise > 0 ? t(`Its ${formatRupees(doing.drop.amountPaise)} goes out of the books too.`, `Iske ${formatRupees(doing.drop.amountPaise)} bhi khate se hat jayenge.`, `इसके ${formatRupees(doing.drop.amountPaise)} भी खाते से हट जाएँगे।`) : t("This record goes.", "Yeh likha hua hat jayega.", "यह लिखा हुआ हट जाएगा।")} onYes={async () => {
        const c = doing.drop;
        if (c.eventId) { const e = w.entries.find((x) => x.id === c.eventId); if (!e) return t("Remove this one in the phone app.", "Ise phone app se hatao.", "इसे फ़ोन ऐप से हटाएँ।"); if (!(await w.push([removeItem(e, new Date().toISOString())]))) return word(w.lang, "failed"); }
        return (await changeFarm(w, (f) => ({ care: f.care.filter((x) => x.id !== c.id) }))) ? null : word(w.lang, "failed");
      }} /> : null}
      {doing === "edit" ? <ActionForm onDone={done} start={{ name: a.name, tag: a.tag ?? "" }} fields={[{ k: "name", label: t("Name", "Naam", "नाम") }, { k: "tag", label: t("Ear tag number", "Kaan ka number", "कान का नंबर"), optional: true }]} onSave={async (v) => ((await changeFarm(w, (f) => ({ animals: f.animals.map((x) => { if (x.id !== a.id) return x; const { tag: _old, ...rest } = x; return { ...rest, name: (v.name ?? "").trim().slice(0, 30) || x.name, ...(v.tag?.trim() ? { tag: v.tag.trim().slice(0, 20) } : {}) }; }) }))) ? null : word(w.lang, "failed"))} />
        : doing === "remove" ? <Confirm label={t("Remove", "Hatao", "हटाएँ")} onDone={onGone} text={t("Only if it was added by mistake. Money already written stays in the books. If it was sold, press Sold it.", "Sirf tab jab galti se juda ho. Likha hua paisa khate mein rahega. Biki ho to Bech di dabao.", "सिर्फ़ तब जब ग़लती से जुड़ा हो। लिखा हुआ पैसा खाते में रहेगा। बिकी हो तो बेच दी दबाएँ।")} onYes={async () => ((await changeFarm(w, (f) => ({ animals: f.animals.filter((x) => x.id !== a.id), care: f.care.filter((c) => c.animalId !== a.id) }))) ? null : word(w.lang, "failed"))} />
          : doing === null ? <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setDoing("edit")} className={small}>{t("Change name or ear number", "Naam ya kaan ka number badlo", "नाम या कान का नंबर बदलें")}</button><button type="button" onClick={() => setDoing("remove")} className={`${small} text-muted`}>{t("Added by mistake, remove", "Galti se juda, hatao", "ग़लती से जुड़ा, हटाएँ")}</button></div> : null}
    </div>
  );
}

/** The month of the dairy: milk by the day it was given, billed or not; everything else from the entries. */
function MonthPanel() {
  const w = useWork(); const t = useSay(); const [month, setMonth] = useState(w.today.slice(0, 7)); const { members } = membersOf(w); const farm = farmOf(w.file(FARM)); const unit = unitOf(members);
  const side = new Map(members.map((m) => [m.partyId, m.direction])); const milk = milkOf(w, month); const yields = yieldsOf(w, month); const short = w.partial && !w.entries.some((e) => e.occurredAt.slice(0, 7) < month);
  const b = monthBook({ yields, sold: milk.filter((e) => side.get(e.partyId) !== "buy"), bought: milk.filter((e) => side.get(e.partyId) === "buy"),
    rows: w.entries.filter((e) => new Date(e.occurredAt).toLocaleDateString("en-CA").startsWith(month)).map((e) => ({ type: e.type, amount: Number(e.amount) || 0, categoryName: categoryName(e.categoryId), tags: tagText(e.tags), note: e.note ?? "", accountId: e.accountId ?? null })) });
  const each = animalYields(yields); const row = (l: string, p: number) => (p > 0 ? <Line key={l} label={l} value={formatRupees(p)} /> : null);
  return (
    <Panel title={t("The month", "Mahine ka hisaab", "महीने का हिसाब")} action={<input type="month" value={month} max={w.today.slice(0, 7)} aria-label={t("Month", "Mahina", "महीना")} onChange={(e) => { if (e.target.value) setMonth(e.target.value); }} className={`${field} !w-auto`} />}>
      {short ? <p className="mb-2 text-xs text-warning">{t("There are more entries than this page holds. See this month in the phone app.", "Entries bahut zyada hain. Yeh mahina phone app mein dekho.", "एंट्री बहुत ज़्यादा हैं। यह महीना फ़ोन ऐप में देखें।")}</p> : null}
      <p className="text-sm text-muted">{b.profitPaise < 0 ? t("Loss", "Nuksaan", "नुक़सान") : t("Left over", "Bacha", "बचा")} · {monthWord(w.lang, month)}</p><p className={`mb-3 text-2xl font-semibold tabular-nums ${b.profitPaise < 0 ? "text-red-400" : ""}`}>{formatRupees(Math.abs(b.profitPaise))}</p>
      <dl>
        {b.madeMl > 0 ? <Line label={t("Milk that came", "Kitna doodh aaya", "कितना दूध आया")} value={qty(b.madeMl, unit)} /> : null}
        <Line label={`${t("Milk to buyers", "Grahakon ko doodh", "ग्राहकों को दूध")}${b.sold.ml > 0 ? ` (${mixed(b.sold)})` : ""}`} value={formatRupees(b.milkPaise)} />{row(t("Ghee, paneer and cash sales", "Ghee, paneer aur nakad bikri", "घी, पनीर और नकद बिक्री"), b.itemsPaise)}{row(t("Other income", "Aur kamai", "और कमाई"), b.otherInPaise)}
        <Line label={t("Money earned", "Kul kamai", "कुल कमाई")} value={formatRupees(b.inPaise)} strong tone="text-emerald-400" />
        {b.feeds.map((f) => <Line key={f.kind} label={of(t, FEED[f.kind as FeedKind] ?? FEED.feed)} value={formatRupees(f.paise)} />)}{row(t("Medicine and doctor", "Dawai aur doctor", "दवाई और डॉक्टर"), b.vetPaise)}{row(t("Milk bought", "Khareeda doodh", "ख़रीदा दूध"), b.boughtPaise)}{row(t("Other costs", "Aur kharche", "और ख़र्च"), b.otherPaise)}
        <Line label={t("Spent", "Kul kharcha", "कुल ख़र्च")} value={formatRupees(b.outPaise)} strong />
        {b.perUnitPaise > 0 ? <Line label={unit === "kg" ? t("Cost of one kg", "Ek kilo ki laagat", "एक किलो की लागत") : t("Cost of one litre", "Ek litre ki laagat", "एक लीटर की लागत")} value={rs(b.perUnitPaise)} /> : null}
        {row(t("Animals bought (not counted above)", "Pashu khareede (upar nahi gine)", "पशु ख़रीदे (ऊपर नहीं गिने)"), b.animalsOutPaise)}{row(t("Animals sold (not counted above)", "Pashu beche (upar nahi gine)", "पशु बेचे (ऊपर नहीं गिने)"), b.animalsInPaise)}
      </dl>
      {each.length > 0 ? <details className="mt-3"><summary className="cursor-pointer text-sm text-muted">{t("Which gave how much", "Kisne kitna doodh diya", "किसने कितना दूध दिया")}</summary><dl>{each.map((y) => <Line key={y.id} label={farm.animals.find((a) => a.id === y.id)?.name ?? "-"} value={`${qty(y.ml, unit)} (${y.days} ${t("days", "din", "दिन")})`} />)}</dl></details> : null}
      <p className="mt-3 text-xs text-muted">{t("Milk counts on the day it was given, billed or not. Your own work and fodder from your own field are not counted.", "Doodh jis din diya usi din ginta hai, bill bana ho ya nahi. Aapki apni mehnat aur apne khet ka chara nahi gina.", "दूध जिस दिन दिया उसी दिन गिनता है, बिल बना हो या नहीं। आपकी अपनी मेहनत और अपने खेत का चारा नहीं गिना।")}</p>
    </Panel>
  );
}

/* ================ the milk that came, on the round's page ================ */
export function MilkCame({ date, shift }: { date: string; shift: Shift }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"write">(); const { members, bills } = membersOf(w); const unit = unitOf(members); const u = unit === "kg" ? "kg" : "L";
  const record = yieldsOf(w, date.slice(0, 7)).find((y) => y.date === date && y.shift === shift) ?? null; const milking = farmOf(w.file(FARM)).animals.filter((a) => here(a) && a.state === "milking");
  const when = shift === "morning" ? t("Morning", "Subah", "सुबह") : t("Evening", "Shaam", "शाम"); const m = record ? milkLeft(record, roster(members, milkOf(w, date.slice(0, 7)), bills, date, shift, "sell")) : null; const text = (ml: number | undefined) => (ml ? litresText(ml) : "");
  return (
    <Panel title={t("Milk that came", "Kitna doodh aaya", "कितना दूध आया")} action={<button type="button" onClick={() => show("write")} className={small}>{record ? t("Edit", "Badlo", "बदलें") : t("Write", "Likho", "लिखें")}</button>}>
      {record && m ? <><dl><Line label={when} value={qty(record.ml, unit)} /><Line label={t("Given", "Diya", "दिया")} value={qty(m.given, unit)} />{record.homeMl + record.usedMl > 0 ? <Line label={t("House and ghee", "Ghar aur ghee", "घर और घी")} value={qty(record.homeMl + record.usedMl, unit)} /> : null}{m.left >= 0 ? <Line label={m.waiting > 0 ? t("Will be left", "Bachega", "बचेगा") : t("Left", "Bacha", "बचा")} value={qty(m.left, unit)} strong tone="text-emerald-400" /> : null}</dl>
        {m.left < 0 ? <p className="mt-2 text-sm text-red-400">{m.waiting > 0 ? t(`${qty(m.left, unit)} short for those still waiting.`, `Jinhe dena baaki hai unke liye ${qty(m.left, unit)} kam padega.`, `जिन्हें देना बाकी है उनके लिए ${qty(m.left, unit)} कम पड़ेगा।`) : t(`${qty(m.left, unit)} more was given than came. Check the figures.`, `Jitna aaya usse ${qty(m.left, unit)} zyada diya likha hai. Ek baar dekh lo.`, `जितना आया उससे ${qty(m.left, unit)} ज़्यादा दिया लिखा है। एक बार देख लें।`)}</p> : null}</>
        : <p className="text-sm text-muted">{t(`Write how much came this ${shift}, and what is left shows by itself.`, `${when} kitna doodh aaya likho, kitna bachega apne aap dikhega.`, `${when} कितना दूध आया लिखें, कितना बचेगा अपने आप दिखेगा।`)}</p>}
      {sheet ? <Sheet title={`${when}: ${t("milk that came", "kitna doodh aaya", "कितना दूध आया")}`} onClose={close}><ActionForm onDone={close} start={{ all: text(record?.ml), home: text(record?.homeMl), used: text(record?.usedMl), ...Object.fromEntries(Object.entries(record?.each ?? {}).map(([id, v]) => [`a:${id}`, text(v)])) }} fields={[
        { k: "all", label: `${t("All of it", "Poora", "पूरा")} (${u})`, type: "number", optional: milking.length > 1, quiet: true, wide: true }, ...(milking.length > 1 ? milking.map((a) => ({ k: `a:${a.id}`, label: `${a.name} (${u})`, type: "number" as const, optional: true, quiet: true })) : []),
        { k: "home", label: `${t("Kept for the house", "Ghar ke liye rakha", "घर के लिए रखा")} (${u})`, type: "number", optional: true, quiet: true }, { k: "used", label: `${t("Made into ghee, paneer, curd", "Ghee, paneer, dahi banaya", "घी, पनीर, दही बनाया")} (${u})`, type: "number", optional: true, quiet: true }]}
        below={() => (milking.length > 1 ? t("Write all of it, or each animal apart; then they are added up.", "Poora likho, ya har ek ka alag; alag likha to jud jayega.", "पूरा लिखें, या हर एक का अलग; अलग लिखा तो जुड़ जाएगा।") : null)}
        onSave={async (v) => {
          const each: Record<string, number> = {}; for (const a of milking) { const ml = mlOf(v[`a:${a.id}`] ?? ""); if (ml === null) return `${a.name}: ${t("write the milk as a number", "doodh number mein likho", "दूध संख्या में लिखें")}`; each[a.id] = ml; }
          const sum = Object.values(each).reduce((s, x) => s + x, 0); const [all, home, used] = [sum > 0 ? sum : mlOf(v.all ?? ""), mlOf(v.home ?? ""), mlOf(v.used ?? "")];
          if (all === null || home === null || used === null) return t("Write the milk as a number.", "Doodh number mein likho.", "दूध संख्या में लिखें।");
          const y = yieldFrom(date, shift, all, home, used, each);
          return (await w.change(yieldFile(date.slice(0, 7)), (f) => { const rest = list<Yield>(f).filter((x) => x.id !== y.id); return y.ml + y.homeMl + y.usedMl > 0 ? [...rest, y] : rest; })) ? null : word(w.lang, "failed");
        }} /></Sheet> : null}
    </Panel>
  );
}

/* ================ one buyer's (or farmer's) whole account ================ */
export function MilkAccount({ person }: { person: OParty }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<"item">(); const first = `${w.today.slice(0, 7)}-01`; const [from, setFrom] = useState(first); const [to, setTo] = useState(w.today);
  const { members, bills } = membersOf(w); const member = members.find((m) => khataOf(m) === person.id || m.partyId === person.id); if (!member) return null;
  const sell = member.direction === "sell"; const yearAgo = `${Number(w.today.slice(0, 4)) - 1}${w.today.slice(4)}`; const start = from < yearAgo ? from : yearAgo;
  const mine = monthsBetween(start, w.today).flatMap((m) => milkOf(w, m)).filter((e) => e.partyId === member.partyId && e.date <= w.today); const billed = lastBilledDay(bills, member.partyId);
  const openPaise = mine.filter((e) => e.date > billed).reduce((s, e) => s + e.amountPaise, 0); const net = person.netPaise ?? 0; const nowPaise = (sell ? net : -net) + openPaise;
  const rows: KhataRow[] = w.entries.filter((e) => e.borrowLendId === person.id || (Array.isArray(e.tags) ? e.tags : []).includes(`cust:${person.id}`)).map((e) => ({ id: e.id, type: e.type, amount: Number(e.amount) || 0, occurredAt: e.occurredAt, note: e.note ?? null, tags: tagText(e.tags), accountName: w.accounts.find((a) => a.id === e.accountId)?.name ?? null }));
  const a = accountOf({ rows, entries: mine.filter((e) => e.date >= from), direction: member.direction, nowPaise, from, to }); const known = !w.partial || w.entries.some((e) => e.occurredAt.slice(0, 10) < from);
  const days = [...new Set(a.milk.map((e) => e.date))]; const fat = a.milk.some((e) => e.fatX10 > 0); const milk = t("Milk", "Doodh", "दूध"); const paid = sell ? t("Money received", "Paisa mila", "पैसा मिला") : t("Money given", "Paisa diya", "पैसा दिया"); const items = t("Other things taken", "Aur jo liya", "और जो लिया");
  const due = a.duePaise < 0 ? t("Advance left", "Advance bacha", "एडवांस बचा") : sell ? t("Total due", "Kul baaki", "कुल बाकी") : t("To give", "Dena hai", "देना है"); const before = a.beforePaise > 0 ? t("Due from before", "Pehle ka baaki", "पहले का बाकी") : t("Advance from before", "Pehle ka advance", "पहले का एडवांस"); const D = (d: string) => dayWord(w.lang, d);
  const cell = (d: string, shift: Shift) => { const x = a.milk.filter((e) => e.date === d && e.shift === shift); return x.length === 0 ? "-" : x.every((e) => e.ml === 0) ? t("none", "nahi liya", "नहीं लिया") : mixed(totalsOf(x)); };
  const message = [w.businessName, t(`${person.name}, your account ${D(from)} to ${D(to)}`, `${person.name}, aapka hisaab ${D(from)} se ${D(to)} tak`, `${person.name}, आपका हिसाब ${D(from)} से ${D(to)} तक`), a.milkPaise > 0 ? `${milk}: ${mixed(totalsOf(a.milk))} = ${formatRupees(a.milkPaise)}` : "", ...a.items.filter((i) => !i.cash).map((i) => `${i.what} = ${formatRupees(i.amountPaise)}`), a.beforePaise !== 0 ? `${before}: ${formatRupees(Math.abs(a.beforePaise))}` : "", a.paidPaise > 0 ? `${paid}: ${formatRupees(a.paidPaise)}` : "", `${due}: ${formatRupees(Math.abs(a.duePaise))}`].filter(Boolean).join("\n");
  const print = () => w.print(bookHtml({ title: person.name, business: w.businessName, address: w.business.address, period: `${D(from)} - ${D(to)}`, head: [word(w.lang, "date"), t("What", "Kya", "क्या"), t("Amount (₹)", "Rakam (₹)", "रकम (₹)")], right: [2], print: word(w.lang, "print"), rows: [
    ...(a.beforePaise !== 0 ? [{ cells: ["", before, rs(a.beforePaise)], bold: true }] : []),
    ...days.map((d) => { const x = a.milk.filter((e) => e.date === d); const f = averageFatX10(x); return { cells: [D(d), `${t("Morning", "Subah", "सुबह")} ${cell(d, "morning")}, ${t("evening", "shaam", "शाम")} ${cell(d, "evening")}${f > 0 ? `, ${t("fat", "fat", "फ़ैट")} ${fatText(f)}` : ""}`, rs(totalsOf(x).amountPaise)] }; }),
    ...(a.milkPaise > 0 ? [{ cells: ["", `${milk}: ${mixed(totalsOf(a.milk))}`, rs(a.milkPaise)], bold: true }] : []),
    ...a.items.map((i) => ({ cells: [D(i.date), `${i.what}${i.cash ? ` (${t("paid then", "usi waqt paisa diya", "उसी वक़्त पैसा दिया")})` : ""}`, rs(i.amountPaise)] })), ...a.paid.map((i) => ({ cells: [D(i.date), [paid, i.account].filter(Boolean).join(" · "), `− ${formatRupees(i.amountPaise)}`] })), { cells: ["", due, formatRupees(Math.abs(a.duePaise))], bold: true }] }));
  return (
    <Panel title={sell ? t("Milk account", "Doodh ka hisaab", "दूध का हिसाब") : t("Milk bought from them", "Inse khareeda doodh", "इनसे ख़रीदा दूध")} action={sell ? <button type="button" onClick={() => show("item")} className={small}>{t("Ghee, paneer…", "Ghee, paneer…", "घी, पनीर…")}</button> : undefined}>
      <p className="text-sm text-muted">{nowPaise < 0 ? t("Advance with the milk till today", "Aaj tak ke doodh ke baad advance", "आज तक के दूध के बाद एडवांस") : sell ? t("To get till today, with milk not billed yet", "Aaj tak lena hai, bina bill ke doodh ke saath", "आज तक लेना है, बिना बिल के दूध के साथ") : t("To give till today, with milk not billed yet", "Aaj tak dena hai, bina bill ke doodh ke saath", "आज तक देना है, बिना बिल के दूध के साथ")}</p><p className="mb-3 mt-1 text-2xl font-semibold tabular-nums">{formatRupees(Math.abs(nowPaise))}</p>
      <div className="mb-3 flex flex-wrap items-end gap-2">{([["from", from, setFrom, t("From", "Kab se", "कब से")], ["to", to, setTo, t("To", "Kab tak", "कब तक")]] as const).map(([k, v, set, l]) => <label key={k} className="grid gap-1.5 text-sm text-muted">{l}<input type="date" value={v} max={w.today} onChange={(e) => { if (e.target.value) set(e.target.value); }} className={`${field} !w-auto`} /></label>)}
        <button type="button" onClick={() => { const last = addDays(first, -1); setFrom(`${last.slice(0, 7)}-01`); setTo(monthLast(last.slice(0, 7))); }} className={small}>{t("Last month", "Pichhla mahina", "पिछला महीना")}</button></div>
      {from > to ? <p className="text-sm text-warning">{t("The first day comes after the last.", "Pehla din aakhri din ke baad hai.", "पहला दिन आख़िरी दिन के बाद है।")}</p> : <>
        <dl>{a.beforePaise !== 0 && known ? <Line label={before} value={formatRupees(Math.abs(a.beforePaise))} /> : null}<Line label={`${milk}${a.milk.length > 0 ? ` (${mixed(totalsOf(a.milk))})` : ""}`} value={formatRupees(a.milkPaise)} />{a.itemsPaise > 0 ? <Line label={items} value={formatRupees(a.itemsPaise)} /> : null}{a.paidPaise > 0 ? <Line label={paid} value={`− ${formatRupees(a.paidPaise)}`} /> : null}<Line label={due} value={formatRupees(Math.abs(a.duePaise))} strong /></dl>
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={print} className={button}><Printer aria-hidden="true" className="size-4 text-muted" />{t("Print or PDF", "Print ya PDF", "प्रिंट या पीडीएफ़")}</button><a href={whatsappUrl(person.phone, message)} target="_blank" rel="noopener noreferrer" className={button}><MessageCircle aria-hidden="true" className="size-4 text-emerald-400" />{t("Send account", "Hisaab bhejo", "हिसाब भेजें")}</a></div>
        {days.length > 0 ? <details className="mt-3" open={days.length <= 31}><summary className="cursor-pointer text-sm text-muted">{t("Day by day", "Din ke hisaab se", "दिन के हिसाब से")} ({days.length})</summary><div className="overflow-x-auto"><table className="mt-2 w-full text-sm"><thead><tr className="text-left text-xs text-muted"><th className="py-1.5 pr-2 font-normal">{word(w.lang, "date")}</th><th className="px-2 text-right font-normal">{t("Morning", "Subah", "सुबह")}</th><th className="px-2 text-right font-normal">{t("Evening", "Shaam", "शाम")}</th>{fat ? <th className="px-2 text-right font-normal">{t("Fat", "Fat", "फ़ैट")}</th> : null}<th className="pl-2 text-right font-normal">₹</th></tr></thead><tbody className="tabular-nums">{[...days].reverse().map((d) => { const x = a.milk.filter((e) => e.date === d); return <tr key={d} className="border-t border-hairline"><td className="whitespace-nowrap py-2 pr-2">{D(d)}</td><td className="px-2 text-right">{cell(d, "morning")}</td><td className="px-2 text-right">{cell(d, "evening")}</td>{fat ? <td className="px-2 text-right">{averageFatX10(x) > 0 ? fatText(averageFatX10(x)) : "-"}</td> : null}<td className="pl-2 text-right">{rs(totalsOf(x).amountPaise)}</td></tr>; })}</tbody></table></div></details> : null}</>}
      {sheet ? <Sheet title={t("What did they take?", "Kya liya?", "क्या लिया?")} onClose={close}><ItemForm khataId={person.id} onDone={close} /></Sheet> : null}
    </Panel>
  );
}

/** Ghee, paneer, extra milk or anything else: on their khata, or paid at once. */
function ItemForm({ khataId, onDone }: { khataId: string; onDone: () => void }) {
  const w = useWork(); const t = useSay(); const send = useTogether(); const mine = farmOf(w.file(FARM)).products; const extra = mine.filter((p) => !(PRODUCT_IDS as readonly string[]).includes(p.id));
  const unitFor = (id: string): ProductUnit => mine.find((p) => p.id === id)?.unit ?? READY_UNIT[id as ReadyProduct] ?? "kg"; const rateFor = (id: string) => mine.find((p) => p.id === id)?.ratePaise ?? 0;
  const read = (v: Record<string, string>) => { const own = v.item === "own"; const unit = own ? ((v.unit as ProductUnit) || "kg") : unitFor(v.item ?? ""); const milli = itemQty(v.qty ?? "", unit); const rate = rupeesToPaise(v.rate ?? "") ?? (own ? 0 : rateFor(v.item ?? "")); return { own, unit, milli, rate, total: milli ? itemPaise(milli, rate) : 0 }; };
  const many = (milli: number, unit: ProductUnit) => (unit === "piece" ? `${litresText(milli)} pc` : milli < 1000 ? `${milli} ${unit === "kg" ? "g" : "ml"}` : qty(milli, unit));
  return <ActionForm onDone={onDone} start={{ item: "ghee", unit: "kg", how: "khata", date: w.today }} fields={[
    { k: "item", label: t("What", "Kya", "क्या"), type: "select", wide: true, options: [...options(t, PRODUCT_IDS, ITEM), ...extra.map((p) => [p.id, p.name] as const), ["own", t("Something else", "Kuch aur", "कुछ और")]] },
    { k: "own", label: t("What is it?", "Kya hai?", "क्या है?"), show: (v) => v.item === "own" }, { k: "unit", label: t("Measured in", "Naap", "नाप"), type: "select", options: options(t, ["kg", "litre", "piece"] as const, UNIT), show: (v) => v.item === "own" },
    { k: "qty", label: t("How much", "Kitna", "कितना"), type: "number", hint: "0.5, 250" }, { k: "rate", label: t("Rate (₹)", "Rate (₹)", "रेट (₹)"), type: "money", optional: true, quiet: true, hint: t("Empty: the last rate.", "Khali: pichhla rate.", "ख़ाली: पिछला रेट।") },
    { k: "how", label: t("Money", "Paisa", "पैसा"), type: "select", options: [["khata", t("On their khata", "Khate par", "खाते पर")], ["cash", t("Paid now", "Abhi diya", "अभी दिया")]] }, { k: "date", label: t("Date", "Tareekh", "तारीख"), type: "date", max: w.today }, { k: "account", label: word(w.lang, "account"), type: "account", wide: true, show: (v) => v.how === "cash" }]}
    below={(v) => { const r = read(v); return r.total > 0 && r.milli ? <span className="flex justify-between gap-3 rounded-xl border border-hairline-strong px-3 py-2.5 text-foreground"><span>{many(r.milli, r.unit)} × {rs(r.rate)}</span><b className="tabular-nums">{formatRupees(r.total)}</b></span> : null; }}
    onSave={async (v) => {
      const r = read(v); if (!r.milli) return t("Write how much.", "Kitna likho.", "कितना लिखें।"); if (r.total <= 0) return t("Write the rate.", "Rate likho.", "रेट लिखें।");
      const name = r.own ? (v.own ?? "").trim().slice(0, 40) : extra.find((p) => p.id === v.item)?.name ?? of(t, ITEM[(v.item as ReadyProduct) ?? "ghee"] ?? ITEM.ghee); const id = r.own ? recordId() : v.item ?? "ghee"; const cash = v.how === "cash";
      const plan: Planned = { type: cash ? "income" : "lend", amount: r.total, ...(cash ? { accountId: v.account ?? "", categoryId: categoryId("income", id === "milk" ? "Dairy / Milk sales" : "Dairy / Ghee, paneer & curd") } : { borrowLendId: khataId }), note: `${name} · ${many(r.milli, r.unit)}`, tags: ["book:shop", `cust:${khataId}`, `${ITEM_TAG}${id}`] };
      if (!(await send([plan], v.date ?? w.today))) return word(w.lang, "failed");
      void changeFarm(w, (f) => ({ products: [...f.products.filter((p) => p.id !== id), { id, name, unit: r.unit, ratePaise: r.rate }] })).catch(() => undefined);
      return null;
    }} />;
}
