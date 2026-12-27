/*
 * S119: the sums a truck owner does before saying yes to a load: what a trip
 * will leave, the freight to ask for, what a truck gives per litre, and how
 * much a body holds. Each calculator is its boxes and what it answers, in
 * the three languages, so the website and the app show the same thing (the
 * app has this same file: features/vehicles/truckCalc.ts). Nothing here is
 * saved. Pure; imports nothing.
 */
export type CalcLang = "en" | "hn" | "hi";
type T3 = readonly [en: string, hn: string, hi: string];
const at = (l: CalcLang) => (l === "en" ? 0 : l === "hn" ? 1 : 2);

export type CalcId = "trip" | "freight" | "average" | "load";
export interface CalcField { k: string; label: T3; /** Put in the box at the start. */ start?: string; hint?: T3; choices?: ReadonlyArray<readonly [value: string, label: T3]>; show?: (v: Readonly<Record<string, string>>) => boolean }
export interface CalcRow { label: string; value: string; kind?: "main" | "bad" | "good" }
export interface Calc { id: CalcId; title: T3; about: T3; fields: readonly CalcField[] }

/** A number typed by a person: "1,550" is 1550; empty or not a number is 0; never below 0. */
export const num = (v: string | undefined): number => { const n = Number((v ?? "").replace(/,/g, "").trim()); return Number.isFinite(n) && n > 0 ? n : 0; };
const paise = (rupees: number) => Math.round(rupees * 100);

/* ---- a trip ---- */
export interface TripSum { earnedPaise: number; goodsPaise: number; dieselPaise: number; restPaise: number; costPaise: number; profitPaise: number; litres: number; /** Selling rate for each unit, or freight, at which nothing is left. */ evenPaise: number }
export function tripSum(v: Readonly<Record<string, string>>): TripSum | null {
    const goods = v.mode !== "freight"; const qty = num(v.qty);
    const earnedPaise = goods ? paise(qty * num(v.sell)) : paise(num(v.freight));
    if (earnedPaise <= 0) { return null; }
    const goodsPaise = goods ? paise(qty * num(v.buy)) : 0;
    const litres = num(v.avg) > 0 ? num(v.km) / num(v.avg) : 0;
    const dieselPaise = num(v.diesel) > 0 ? paise(num(v.diesel)) : paise(litres * num(v.price));
    const restPaise = ["toll", "driver", "loading", "other"].reduce((s, k) => s + paise(num(v[k])), 0);
    const costPaise = goodsPaise + dieselPaise + restPaise;
    return { earnedPaise, goodsPaise, dieselPaise, restPaise, costPaise, profitPaise: earnedPaise - costPaise, litres, evenPaise: goods ? Math.ceil(costPaise / qty) : costPaise };
}

/* ---- the freight to ask ---- */
export interface FreightSum { fixedPerKmPaise: number; runPerKmPaise: number; tripCostPaise: number; askPaise: number }
export function freightSum(v: Readonly<Record<string, string>>): FreightSum | null {
    const km = num(v.km); const monthKm = num(v.monthKm); const avg = num(v.avg); const price = num(v.price);
    if (km <= 0 || monthKm <= 0 || avg <= 0 || price <= 0) { return null; }
    const month = num(v.emi) + num(v.salary) + num(v.yearly) / 12 + num(v.repair);
    const fixed = month / monthKm; const run = price / avg;
    const cost = (fixed + run) * km + num(v.toll);
    return { fixedPerKmPaise: paise(fixed), runPerKmPaise: paise(run), tripCostPaise: paise(cost), askPaise: paise(cost * (1 + num(v.profit) / 100)) };
}

/* ---- average ---- */
export function averageSum(v: Readonly<Record<string, string>>): { kmPerLitre: number; perKmPaise: number; totalPaise: number } | null {
    const km = num(v.end) > 0 ? num(v.end) - num(v.begin) : 0; const litres = num(v.litres);
    return km > 0 && litres > 0 ? { kmPerLitre: km / litres, perKmPaise: paise((litres * num(v.price)) / km), totalPaise: paise(litres * num(v.price)) } : null;
}

/* ---- a full body ---- */
export function loadSum(v: Readonly<Record<string, string>>): { cft: number; tons: number; worthPaise: number } | null {
    const cft = num(v.length) * num(v.width) * num(v.height);
    if (cft <= 0) { return null; }
    const tons = (cft * num(v.kg)) / 1000;
    return { cft, tons, worthPaise: paise(cft * num(v.rate)) };
}

const KM: T3 = ["Total km (going and coming)", "Kul km (aana-jaana)", "कुल किमी (आना-जाना)"];
const AVG: T3 = ["Truck average (km per litre)", "Gaadi ka average (km/litre)", "गाड़ी का औसत (किमी/लीटर)"];
const PRICE: T3 = ["Diesel price (₹ per litre)", "Diesel ka rate (₹/litre)", "डीज़ल का रेट (₹/लीटर)"];
const TOLL: T3 = ["Toll (₹)", "Toll (₹)", "टोल (₹)"];
const goods = (v: Readonly<Record<string, string>>) => v.mode !== "freight";

export const CALCS: readonly Calc[] = [
    { id: "trip", title: ["Trip profit", "Trip ka munafa", "ट्रिप का मुनाफ़ा"], about: ["What is left after the material, diesel and every expense.", "Maal, diesel aur sab kharche ke baad kitna bachega.", "माल, डीज़ल और सब ख़र्च के बाद कितना बचेगा।"], fields: [
        { k: "mode", label: ["How do you earn?", "Kamai kaise hoti hai?", "कमाई कैसे होती है?"], choices: [["goods", ["I buy and sell the material", "Maal kharid kar bechta hoon", "माल ख़रीदकर बेचता हूँ"]], ["freight", ["Only freight", "Sirf bhaada", "सिर्फ़ भाड़ा"]]] },
        { k: "qty", label: ["Quantity (ton or cft)", "Kitna maal (ton ya cft)", "कितना माल (टन या सीएफ़टी)"], show: goods },
        { k: "sell", label: ["Selling rate (₹)", "Kitne mein bechoge (₹ rate)", "कितने में बेचेंगे (₹ रेट)"], show: goods },
        { k: "buy", label: ["Buying rate (₹)", "Kitne mein kharida (₹ rate)", "कितने में ख़रीदा (₹ रेट)"], show: goods },
        { k: "freight", label: ["Freight (₹)", "Bhaada (₹)", "भाड़ा (₹)"], show: (v) => !goods(v) },
        { k: "km", label: KM }, { k: "avg", label: AVG }, { k: "price", label: PRICE },
        { k: "diesel", label: ["Or the diesel bill (₹)", "Ya seedha diesel ka paisa (₹)", "या सीधा डीज़ल का पैसा (₹)"], hint: ["If you fill this, km and average are not used.", "Ye bharoge to km aur average nahi lagega.", "यह भरेंगे तो किमी और औसत नहीं लगेगा।"] },
        { k: "toll", label: TOLL }, { k: "driver", label: ["Driver and khalasi (₹)", "Driver aur khalasi (₹)", "ड्राइवर और खलासी (₹)"] }, { k: "loading", label: ["Loading and unloading (₹)", "Loading-unloading (₹)", "लोडिंग-अनलोडिंग (₹)"] }, { k: "other", label: ["Other expenses (₹)", "Aur kharche (₹)", "और ख़र्च (₹)"] },
    ] },
    { id: "freight", title: ["Freight to ask", "Kitna bhaada maangein", "कितना भाड़ा माँगें"], about: ["Puts the EMI, salary and insurance into each km, so a trip is not sold below its cost.", "EMI, tankhwah aur beema bhi har km mein jodta hai, taki ghaate mein trip na jaye.", "ईएमआई, तनख्वाह और बीमा भी हर किमी में जोड़ता है, ताकि घाटे में ट्रिप न जाए।"], fields: [
        { k: "km", label: KM }, { k: "avg", label: AVG }, { k: "price", label: PRICE }, { k: "toll", label: TOLL },
        { k: "monthKm", label: ["Km the truck runs in a month", "Mahine mein gaadi kitna km chalti hai", "महीने में गाड़ी कितने किमी चलती है"] },
        { k: "emi", label: ["EMI in a month (₹)", "Mahine ki EMI (₹)", "महीने की ईएमआई (₹)"] }, { k: "salary", label: ["Driver and khalasi pay in a month (₹)", "Driver-khalasi ki mahine ki tankhwah (₹)", "ड्राइवर-खलासी की महीने की तनख्वाह (₹)"] },
        { k: "yearly", label: ["Insurance, tax, permit, fitness in a year (₹)", "Saal ka beema, tax, permit, fitness (₹)", "साल का बीमा, टैक्स, परमिट, फ़िटनेस (₹)"] }, { k: "repair", label: ["Tyres and repair in a month (₹)", "Mahine ka tyre aur repair (₹)", "महीने का टायर और मरम्मत (₹)"] },
        { k: "profit", label: ["Profit you want (%)", "Kitna munafa chahiye (%)", "कितना मुनाफ़ा चाहिए (%)"], start: "15" },
    ] },
    { id: "average", title: ["Diesel average", "Diesel ka average", "डीज़ल का औसत"], about: ["Fill the tank full, run the truck, fill it full again.", "Tanki full karo, gaadi chalao, phir se full karo.", "टंकी फ़ुल करें, गाड़ी चलाएँ, फिर से फ़ुल करें।"], fields: [
        { k: "begin", label: ["Meter at the first full tank", "Pehli baar full par meter", "पहली बार फ़ुल पर मीटर"] }, { k: "end", label: ["Meter at the next full tank", "Dusri baar full par meter", "दूसरी बार फ़ुल पर मीटर"] },
        { k: "litres", label: ["Litres filled the second time", "Dusri baar kitna litre dala", "दूसरी बार कितना लीटर डाला"] }, { k: "price", label: PRICE },
    ] },
    { id: "load", title: ["CFT and ton", "CFT aur ton", "सीएफ़टी और टन"], about: ["How much the body holds. The weight is near, not exact: wet sand weighs more. The weighbridge slip is the one to trust.", "Body mein kitna maal aata hai. Wajan andaaza hai: geela balu bhaari hota hai. Kaante ki parchi hi sahi maano.", "बॉडी में कितना माल आता है। वज़न अंदाज़ा है: गीला बालू भारी होता है। काँटे की पर्ची ही सही मानें।"], fields: [
        { k: "length", label: ["Length (feet)", "Lambai (feet)", "लंबाई (फ़ीट)"] }, { k: "width", label: ["Width (feet)", "Chaudai (feet)", "चौड़ाई (फ़ीट)"] }, { k: "height", label: ["Height of material (feet)", "Maal ki unchai (feet)", "माल की ऊँचाई (फ़ीट)"] },
        { k: "kg", label: ["Weight of one cft (kg)", "Ek cft ka wajan (kg)", "एक सीएफ़टी का वज़न (किलो)"], start: "45", hint: ["Dry sand is about 45. Change it for your material.", "Sukha balu lagbhag 45. Apne maal ke hisaab se badlo.", "सूखा बालू लगभग 45। अपने माल के हिसाब से बदलें।"] },
        { k: "rate", label: ["Rate of one cft (₹)", "Ek cft ka rate (₹)", "एक सीएफ़टी का रेट (₹)"] },
    ] },
];

export const calcText = (l: CalcLang, t: T3): string => t[at(l)] ?? t[0];
export const calcStart = (c: Calc): Record<string, string> => Object.fromEntries(c.fields.map((f) => [f.k, f.start ?? f.choices?.[0]?.[0] ?? ""]));

/** What a calculator answers; empty until enough is filled in. */
export function calcRows(id: CalcId, v: Readonly<Record<string, string>>, lang: CalcLang, rs: (paise: number) => string): CalcRow[] {
    const t = (en: string, hn: string, hi: string) => calcText(lang, [en, hn, hi]);
    const few = (n: number, d = 2) => String(Math.round(n * 10 ** d) / 10 ** d);
    if (id === "trip") {
        const s = tripSum(v); if (!s) { return []; }
        return [
            { label: t("You earn", "Kamai", "कमाई"), value: rs(s.earnedPaise) }, ...(s.goodsPaise > 0 ? [{ label: t("Material", "Maal", "माल"), value: rs(s.goodsPaise) }] : []),
            { label: s.litres > 0 && num(v.diesel) === 0 ? `${t("Diesel", "Diesel", "डीज़ल")} (${few(s.litres, 1)} L)` : t("Diesel", "Diesel", "डीज़ल"), value: rs(s.dieselPaise) }, { label: t("Toll, driver and the rest", "Toll, driver aur baaki", "टोल, ड्राइवर और बाकी"), value: rs(s.restPaise) }, { label: t("All expenses", "Kul kharcha", "कुल ख़र्च"), value: rs(s.costPaise) },
            { label: s.profitPaise < 0 ? t("Loss", "Nuksaan", "नुक़सान") : t("Left with you", "Aapko bachega", "आपको बचेगा"), value: rs(Math.abs(s.profitPaise)), kind: s.profitPaise < 0 ? "bad" : "good" },
            { label: goods(v) ? t("Do not sell below this rate", "Is rate se neeche mat becho", "इस रेट से नीचे न बेचें") : t("Do not go below this freight", "Is bhaade se neeche mat jao", "इस भाड़े से नीचे न जाएँ"), value: rs(s.evenPaise) },
        ];
    }
    if (id === "freight") {
        const s = freightSum(v); if (!s) { return []; }
        return [{ label: t("Diesel for one km", "Ek km ka diesel", "एक किमी का डीज़ल"), value: rs(s.runPerKmPaise) }, { label: t("EMI, pay, insurance for one km", "Ek km par EMI, tankhwah, beema", "एक किमी पर ईएमआई, तनख्वाह, बीमा"), value: rs(s.fixedPerKmPaise) },
            { label: t("This trip costs you", "Is trip ka asli kharcha", "इस ट्रिप का असली ख़र्च"), value: rs(s.tripCostPaise) }, { label: t("Ask at least", "Kam se kam itna maango", "कम से कम इतना माँगें"), value: rs(s.askPaise), kind: "main" }];
    }
    if (id === "average") {
        const s = averageSum(v); if (!s) { return []; }
        return [{ label: t("Average", "Average", "औसत"), value: `${few(s.kmPerLitre)} km/L`, kind: "main" }, ...(s.totalPaise > 0 ? [{ label: t("Diesel for one km", "Ek km ka diesel", "एक किमी का डीज़ल"), value: rs(s.perKmPaise) }, { label: t("Diesel in all", "Kul diesel", "कुल डीज़ल"), value: rs(s.totalPaise) }] : [])];
    }
    const s = loadSum(v); if (!s) { return []; }
    return [{ label: "CFT", value: few(s.cft, 1), kind: "main" }, ...(s.tons > 0 ? [{ label: t("Weight, about", "Wajan, lagbhag", "वज़न, लगभग"), value: `${few(s.tons)} ${t("ton", "ton", "टन")}` }] : []), ...(s.worthPaise > 0 ? [{ label: t("Price", "Kul daam", "कुल दाम"), value: rs(s.worthPaise) }] : [])];
}
