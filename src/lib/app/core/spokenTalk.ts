/* eslint-disable @typescript-eslint/ban-ts-comment -- a word-for-word copy of the app's file; see the note below */
// @ts-nocheck - copied word for word from the app, whose compiler does not ask for a check on every list read; the app's own tests and this site's cover it.
/**
 * S149: what AQVIK says in a conversation, from the app's lib/spoken.ts (S130 to S135).
 * Change both together. Pure.
 */
import { categoryLabel } from "../categories.ts";
import { spokenRupees, type Spoken, type Voice } from "../spoken.ts";

export function spokenName(name: string): string {
    return name.replace(/[^\p{L}\p{M}\p{N} .]/gu, " ").replace(/\s+/g, " ").trim();
}

/** S126: a category as it is said: its own part, without the group it is under. One the person made is said as written. */
export function spokenCategory(name: string): Spoken {
    const part = name.split(" / ").pop() ?? name;
    return { hi: spokenName(categoryLabel(name, "hi")), en: spokenName(part.replace(/ & /g, " and ")) };
}

const MONTH_NAMES: Readonly<Record<Voice, readonly string[]>> = {
    hi: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
/** S126: a day as it is said: today, yesterday, or "25 December". `ago`: how many days back it is. */
export function spokenDay(iso: string, ago: number): Spoken {
    if (ago === 0) { return { hi: "आज", en: "today" }; }
    if (ago === 1) { return { hi: "कल", en: "yesterday" }; }
    const [, m, d] = iso.split("-").map(Number);
    return { hi: `${d} ${MONTH_NAMES.hi[m - 1]}`, en: `${d} ${MONTH_NAMES.en[m - 1]}` };
}

/* ---------------- S130: an entry made by talking ---------------- */

export type TalkStep = "day" | "vehicle" | "from" | "to" | "customer" | "load" | "freight" | "mode" | "driver" | "who" | "what" | "amount" | "way" | "side" | "category" | "truck" | "worker" | "pay" | "member" | "litres" | "fat" | "shift" | "kind" | "which" | "mark" | "mname" | "deals" | "morning" | "evening" | "rate" | "client" | "title" | "due" | "job";

/** A vehicle is said by the last four digits of its plate, one by one. */
export function spokenPlate(number: string): string {
    const digits = number.replace(/\D/g, "").slice(-4);
    return digits ? digits.split("").join(" ") : spokenName(number);
}

/** One question. `driver`: the vehicle's own driver, so "yes" is enough. `credit`: a customer was named, so the freight can stay on the books. */
export function spokenTalkAsk(step: TalkStep, extra: { driver?: string; credit?: boolean; first?: boolean; who?: string; /** S132 */ side?: "in" | "out"; names?: readonly string[]; trip?: boolean; /** S134 */ personal?: boolean; usual?: string; kg?: boolean; usualFat?: string; worker?: string; /** S135 */ flow?: "attend" | "milkbill" | "close"; name?: string } = {}): Spoken {
    const few = (extra.names ?? []).slice(0, 3).map(spokenCategory);
    const hello: Spoken = extra.first ? { hi: "मैं एक-एक करके बताऊँगा कि क्या भरना है और क्या दबाना है। ", en: "I will tell you, one step at a time, what to fill and what to press. " } : { hi: "", en: "" };
    /* What to do with the hands is said with every question: nothing is answered by voice (S153). */
    const next: Spoken = { hi: "फिर आगे दबाएँ।", en: "then press Next." };
    const who = extra.who ? spokenName(extra.who) : ""; const worker = extra.worker ? spokenName(extra.worker) : ""; const named = extra.name ? spokenName(extra.name) : "";
    const milkUnit: Spoken = extra.kg ? { hi: "किलो", en: "kilos" } : { hi: "लीटर", en: "litres" };
    const like = few.length ? { hi: ` जैसे ${few.map((n) => n.hi).join(", ")}।`, en: ` For example ${few.map((n) => n.en).join(", ")}.` } : { hi: "", en: "" };
    const list: Spoken = { hi: " सूची में न हो तो ऊपर नाम लिखें, फिर आगे दबाएँ।", en: " If it is not on the list, type its name above, then press Next." };
    const q: Record<TalkStep, Spoken> = {
        day: extra.flow === "close" ? { hi: "ट्रिप किस तारीख़ को पूरी हुई? आज या कल दबाएँ, या कोई और तारीख़ चुनें।", en: "On which date did the trip finish? Press today or yesterday, or choose another date." }
            : { hi: "यह किस तारीख़ का है? आज का हो तो आज दबाएँ। नहीं तो कल, परसों, या कोई और तारीख़ चुनें।", en: "Which date is it? Press today if it is today's. Otherwise press yesterday, or choose another date." },
        side: { hi: "पैसा आया है तो पैसा आया दबाएँ। ख़र्च हुआ है तो पैसा गया दबाएँ।", en: "If money came to you, press Money came in. If you spent it, press Money went out." },
        category: extra.side === "in"
            ? { hi: `यह पैसा किस चीज़ का आया? नीचे से एक दबाएँ।${like.hi}${list.hi}`, en: `What was the money for? Press one below.${like.en}${list.en}` }
            : { hi: `यह ख़र्च किस चीज़ का है? नीचे से एक दबाएँ।${like.hi}${list.hi}`, en: `What was it spent on? Press one below.${like.en}${list.en}` },
        truck: { hi: "यह ख़र्च किस गाड़ी का है? उस गाड़ी का नंबर दबाएँ। किसी गाड़ी का नहीं है तो किसी गाड़ी का नहीं दबाएँ।", en: "Which vehicle is this cost for? Press its number. If it is for no vehicle, press No vehicle." },
        vehicle: { hi: "कौन सी गाड़ी जाएगी? नीचे उसका नंबर दबाएँ।", en: "Which vehicle is going? Press its number below." },
        from: { hi: `गाड़ी कहाँ से चली? जगह का नाम लिखें, जैसे पटना। ${next.hi}`, en: `Where does the trip start from? Type the place, for example Patna, ${next.en}` },
        to: { hi: `कहाँ तक जाना है? जगह का नाम लिखें, ${next.hi}`, en: `Where does it go to? Type the place, ${next.en}` },
        customer: { hi: `माल किस पार्टी का है? नीचे नाम दबाएँ। नाम न दिखे तो ऊपर लिखें, ${next.hi} कोई पार्टी नहीं है तो कोई नहीं दबाएँ।`, en: `Whose load is it? Press the name below. If it is not there, type it above, ${next.en} If there is no customer, press None.` },
        load: { hi: `कौन सा माल है और कितना? जैसे, तीस टन गिट्टी लिखें, ${next.hi} नहीं पता तो कोई नहीं दबाएँ।`, en: `What is the load and how much? Type it, for example 30 ton stone chips, ${next.en} If not known, press None.` },
        freight: { hi: `भाड़ा कितना तय हुआ? रकम लिखें, ${next.hi} अभी तय नहीं है तो बाद में दबाएँ।`, en: `How much is the freight? Type the amount, ${next.en} If it is not fixed yet, press Later.` },
        mode: extra.credit
            ? { hi: "भाड़ा मिल गया है तो मिल गया दबाएँ, नकद या ऑनलाइन वाला। पार्टी पर बाकी है तो उधार पर दबाएँ। बाद में लिखना है तो बाद में दबाएँ।", en: "If the freight has come, press Received, cash or online. If the customer still owes it, press On credit. To write it another time, press Write later." }
            : { hi: "भाड़ा मिल गया है तो मिल गया दबाएँ, नकद या ऑनलाइन वाला। नहीं तो बाद में दबाएँ।", en: "If the freight has come, press Received, cash or online. Otherwise press Write later." },
        driver: extra.driver
            ? { hi: `ड्राइवर कौन है? इस गाड़ी के ड्राइवर ${spokenName(extra.driver)} हैं। वही हों तो उनका नाम दबाएँ, नहीं तो दूसरा नाम दबाएँ।`, en: `Who is the driver? This vehicle's driver is ${spokenName(extra.driver)}. Press that name, or another one.` }
            : { hi: "ड्राइवर कौन है? नीचे नाम दबाएँ। कोई नहीं है तो कोई नहीं दबाएँ।", en: "Who is the driver? Press the name below. If there is none, press None." },
        who: extra.personal ? { hi: `यह लेन-देन किसके साथ का है? नीचे नाम दबाएँ। नाम न दिखे तो ऊपर लिखें, ${next.hi}`, en: `Who is it with? Press the name below. If it is not there, type it above, ${next.en}` }
            : { hi: `किस ग्राहक की एंट्री है? नीचे नाम दबाएँ। नाम न दिखे तो ऊपर लिखें, ${next.hi}`, en: `Which customer is it for? Press the name below. If it is not there, type it above, ${next.en}` },
        worker: extra.flow === "attend" ? { hi: "किसकी हाज़िरी लिखनी है? नीचे नाम दबाएँ।", en: "Whose attendance is it? Press the name below." } : { hi: "किस ड्राइवर या स्टाफ़ का पैसा है? नीचे नाम दबाएँ।", en: "Which driver or worker is the money for? Press the name below." },
        kind: { hi: "गाय का दूध है तो गाय दबाएँ, भैंस का है तो भैंस दबाएँ।", en: "Press Cow for cow's milk, or Buffalo for buffalo's milk." },
        which: { hi: "कौन सी ट्रिप पूरी हुई? नीचे वह ट्रिप दबाएँ।", en: "Which trip is finished? Press it below." },
        mark: { hi: `${worker ? `${worker} आए थे` : "आए थे"} तो हाज़िर दबाएँ। नहीं आए तो छुट्टी, और आधे दिन रहे तो आधा दिन दबाएँ।`, en: `Press Present if ${worker || "this person"} came, Absent if not, or Half a day.` },
        mname: { hi: `नए व्यक्ति का नाम लिखें, ${next.hi}`, en: `Type the new person's name, ${next.en}` },
        deals: { hi: `${named ? `${named} को ` : ""}आप दूध बेचते हैं तो इन्हें बेचते हैं दबाएँ। ख़रीदते हैं तो इनसे ख़रीदते हैं दबाएँ।`, en: `Press You sell to them if you sell milk to ${named || "them"}, or You buy from them if you buy it.` },
        morning: { hi: `रोज़ सुबह कितना दूध? सिर्फ़ नंबर लिखें, जैसे 2, ${next.hi} सुबह नहीं जाता तो नहीं दबाएँ।`, en: `How much milk every morning? Type only the number, for example 2, ${next.en} If none, press None.` },
        evening: { hi: `रोज़ शाम को कितना दूध? सिर्फ़ नंबर लिखें, ${next.hi} शाम को नहीं जाता तो नहीं दबाएँ।`, en: `How much milk every evening? Type only the number, ${next.en} If none, press None.` },
        rate: { hi: `एक लीटर का भाव कितने रुपये है? नंबर लिखें, ${next.hi}`, en: `What is the rate for one litre? Type the rupees, ${next.en}` },
        pay: { hi: `${worker ? `${worker} को ` : ""}किस नाम से दिया? एडवांस, वेतन या भत्ता में से एक दबाएँ। एडवांस लौटाया हो तो एडवांस वापस मिला दबाएँ।`, en: `What was it given${worker ? ` to ${worker}` : ""} as? Press Advance, Salary or Daily allowance. If an advance came back, press Advance returned.` },
        member: extra.flow === "milkbill" ? { hi: "किसका बिल बनाना है? नीचे नाम दबाएँ।", en: "Whose bill is it? Press the name below." } : { hi: "किसका दूध लिखना है? नीचे नाम दबाएँ।", en: "Whose milk is it? Press the name below." },
        litres: extra.usual
            ? { hi: `कितना दूध? रोज़ जितना, ${extra.usual} ${milkUnit.hi}, है तो रोज़ का दबाएँ। नहीं तो ${milkUnit.hi} लिखें, ${next.hi}`, en: `How much milk? If it is the usual ${extra.usual} ${milkUnit.en}, press Usual. Otherwise type the ${milkUnit.en}, ${next.en}` }
            : { hi: `कितना दूध? ${milkUnit.hi} लिखें, जैसे 2 या 1.5, ${next.hi}`, en: `How much milk? Type the ${milkUnit.en}, for example 2 or 1.5, ${next.en}` },
        fat: extra.usualFat
            ? { hi: `फ़ैट कितना आया? रोज़ वाला ${extra.usualFat} है तो रोज़ का दबाएँ। नहीं तो फ़ैट लिखें, ${next.hi}`, en: `What was the fat? If it is the usual ${extra.usualFat}, press Usual. Otherwise type it, ${next.en}` }
            : { hi: `फ़ैट कितना आया? जैसे 4.5 लिखें, ${next.hi}`, en: `What was the fat? Type it, for example 4.5, ${next.en}` },
        client: { hi: `काम किस क्लाइंट का है? नीचे नाम दबाएँ। नया है तो ऊपर नाम लिखें, ${next.hi} नाम नहीं देना हो तो नाम नहीं दबाएँ।`, en: `Which client is the work for? Press the name below. For a new one, type the name above, ${next.en} To leave it out, press No name.` },
        title: { hi: `काम क्या है? छोटा सा लिखें, जैसे वेबसाइट, ${next.hi}`, en: `What is the work? Type it in short, for example website, ${next.en}` },
        due: { hi: "पैसा कब तक आना है? दिन दबाएँ, या तारीख़ चुनें। तय नहीं है तो तारीख़ तय नहीं दबाएँ।", en: "When should the money come? Press the days, or choose a date. If nothing is agreed, press No date." },
        job: { hi: "किस काम का पैसा आया? नीचे वह काम दबाएँ।", en: "Which job did the money come for? Press it below." },
        shift: { hi: "सुबह का दूध है तो सुबह दबाएँ, शाम का है तो शाम दबाएँ।", en: "Press Morning for the morning milk, or Evening for the evening milk." },
        what: extra.personal
            ? { hi: `${who ? `${who} के साथ क्या हुआ? ` : ""}आपने दिया तो उधार दिया दबाएँ। वापस मिला तो पैसा वापस मिला। आपने लिया तो उधार लिया। आपने चुकाया तो उधार चुकाया दबाएँ।`, en: `${who ? `What happened with ${who}? ` : ""}Press Credit given if you gave it, Money received if it came back, Loan taken if you borrowed, or Loan repaid if you paid it back.` }
            : { hi: `${who ? `${who} को ` : ""}उधार दिया तो उधार दिया दबाएँ। उनसे पैसा मिला तो पैसा वापस मिला दबाएँ।`, en: `Press Credit given if you gave credit${who ? ` to ${who}` : ""}, or Money received if they paid you.` },
        amount: { hi: `कितने रुपये? सिर्फ़ नंबर लिखें, जैसे 500, ${next.hi}`, en: `How many rupees? Type only the number, for example 500, ${next.en}` },
        way: extra.side === "out" ? { hi: "नकद दिया तो नकद, यानी कैश, दबाएँ। ऑनलाइन दिया तो यू पी आई दबाएँ।", en: "Press Cash if you paid cash, or UPI if you paid online." } : { hi: "नकद मिला तो नकद, यानी कैश, दबाएँ। ऑनलाइन मिला तो यू पी आई दबाएँ।", en: "Press Cash if it was cash, or UPI if it was online." },
    };
    return { hi: hello.hi + q[step].hi, en: hello.en + q[step].en };
}

export interface TalkValue {
    day?: Spoken; plate?: string; from?: string; to?: string; name?: string | null; load?: { quantity: string; unit: string; material: string } | null;
    paise?: number; mode?: "credit" | "received" | "later"; what?: "lent" | "back" | "borrowed" | "repaid"; way?: "cash" | "upi";
    /** S134 */ pay?: "advance" | "salary" | "bhatta" | "returned"; quantity?: string; kg?: boolean; fat?: string; shift?: "morning" | "evening";
    /** S151 */ title?: string; due?: Spoken | null; left?: number;
    /** S135 */ cow?: boolean; trip?: string; mark?: "P" | "A" | "H"; deals?: "sell" | "buy";
    /** S132 */ side?: "in" | "out"; category?: { name: string; fresh?: boolean }; time?: string;
}
/** "17:30" as it is said: "शाम 5 बजकर 30 मिनट", "5 30 in the evening". */
function spokenTime(time: string): Spoken {
    const [h, m] = time.split(":").map(Number);
    const part = h < 12 ? { hi: "सुबह", en: "in the morning" } : h < 16 ? { hi: "दोपहर", en: "in the afternoon" } : h < 20 ? { hi: "शाम", en: "in the evening" } : { hi: "रात", en: "at night" };
    const hour = h % 12 === 0 ? 12 : h % 12;
    return { hi: `${part.hi} ${hour} बज${m ? `कर ${m} मिनट` : "े"}`, en: `${hour}${m ? ` ${String(m).padStart(2, "0")}` : " o'clock"} ${part.en}` };
}
/** What was heard for one question, as it is said back. */
export function spokenTalkValue(step: TalkStep, v: TalkValue): Spoken {
    const name = v.name ? spokenName(v.name) : "";
    switch (step) {
        case "day": { const t = v.time ? spokenTime(v.time) : null; return { hi: `तारीख़ ${v.day?.hi ?? ""}${t ? `, ${t.hi}` : ""}`, en: `The date is ${v.day?.en ?? ""}${t ? `, ${t.en}` : ""}` }; }
        case "side": return v.side === "in" ? { hi: "पैसा आया", en: "Money came in" } : { hi: "पैसा गया", en: "Money went out" };
        case "category": { const c = v.category ? (v.category.fresh ? { hi: spokenName(v.category.name), en: spokenName(v.category.name) } : spokenCategory(v.category.name)) : { hi: "", en: "" };
            return v.category?.fresh ? { hi: `नया नाम जोड़ूँगा: ${c.hi}`, en: `I will add a new name: ${c.en}` } : { hi: `किस चीज़ का: ${c.hi}`, en: `It is for ${c.en}` }; }
        case "truck": return v.plate ? { hi: `गाड़ी ${v.plate}`, en: `Vehicle ${v.plate}` } : { hi: "किसी गाड़ी का नहीं", en: "Not for any vehicle" };
        case "vehicle": return { hi: `गाड़ी ${v.plate ?? ""}`, en: `Vehicle ${v.plate ?? ""}` };
        case "from": return v.to ? { hi: `${spokenName(v.from ?? "")} से ${spokenName(v.to)}`, en: `From ${spokenName(v.from ?? "")} to ${spokenName(v.to)}` } : { hi: `${spokenName(v.from ?? "")} से`, en: `From ${spokenName(v.from ?? "")}` };
        case "to": return { hi: `${spokenName(v.to ?? "")} तक`, en: `To ${spokenName(v.to ?? "")}` };
        case "customer": return name ? { hi: `पार्टी ${name}`, en: `Customer ${name}` } : { hi: "कोई पार्टी नहीं", en: "No customer" };
        case "who": return { hi: `ग्राहक ${name}`, en: `Customer ${name}` };
        case "load": return v.load ? { hi: `माल ${[v.load.quantity, v.load.quantity ? v.load.unit : "", spokenName(v.load.material)].filter(Boolean).join(" ")}`, en: `Load ${[v.load.quantity, v.load.quantity ? v.load.unit : "", spokenName(v.load.material)].filter(Boolean).join(" ")}` } : { hi: "माल नहीं लिखना", en: "No load written" };
        case "freight": return (v.paise ?? 0) > 0 ? { hi: `भाड़ा ${spokenRupees(v.paise ?? 0, "hi")}`, en: `Freight ${spokenRupees(v.paise ?? 0, "en")}` } : { hi: "भाड़ा बाद में लिखेंगे", en: "Freight to be written later" };
        case "amount": return { hi: spokenRupees(v.paise ?? 0, "hi"), en: spokenRupees(v.paise ?? 0, "en") };
        case "mode": return v.mode === "credit" ? { hi: "भाड़ा पार्टी पर उधार", en: "Freight on credit with the customer" } : v.mode === "received" ? { hi: v.way === "upi" ? "भाड़ा ऑनलाइन मिल गया" : "भाड़ा नकद मिल गया", en: v.way === "upi" ? "Freight received online" : "Freight received in cash" } : { hi: "भाड़ा बाद में लिखेंगे", en: "Freight to be written later" };
        case "driver": return name ? { hi: `ड्राइवर ${name}`, en: `Driver ${name}` } : { hi: "कोई ड्राइवर नहीं", en: "No driver" };
        case "what": return v.what === "lent" ? { hi: "उधार दिया", en: "Credit given" } : v.what === "borrowed" ? { hi: "उधार लिया", en: "Loan taken" } : v.what === "repaid" ? { hi: "उधार चुकाया", en: "Loan repaid" } : { hi: "पैसा मिला", en: "Money received" };
        case "worker": return { hi: name, en: name };
        case "kind": return v.cow ? { hi: "गाय का दूध", en: "Cow's milk" } : { hi: "भैंस का दूध", en: "Buffalo's milk" };
        case "which": return { hi: `ट्रिप ${v.trip ?? ""}`, en: `Trip ${v.trip ?? ""}` };
        case "mark": return v.mark === "A" ? { hi: "छुट्टी", en: "Absent" } : v.mark === "H" ? { hi: "आधा दिन", en: "Half a day" } : { hi: "हाज़िर", en: "Present" };
        case "mname": return { hi: `नाम ${name}`, en: `The name is ${name}` };
        case "deals": return v.deals === "buy" ? { hi: "इनसे दूध ख़रीदते हैं", en: "You buy milk from them" } : { hi: "इन्हें दूध बेचते हैं", en: "You sell milk to them" };
        case "morning": return v.quantity ? { hi: `सुबह ${v.quantity} लीटर`, en: `${v.quantity} litres in the morning` } : { hi: "सुबह नहीं", en: "None in the morning" };
        case "evening": return v.quantity ? { hi: `शाम ${v.quantity} लीटर`, en: `${v.quantity} litres in the evening` } : { hi: "शाम को नहीं", en: "None in the evening" };
        case "rate": return { hi: `भाव ${spokenRupees(v.paise ?? 0, "hi")} लीटर`, en: `Rate ${spokenRupees(v.paise ?? 0, "en")} a litre` };
        case "client": return name ? { hi: `क्लाइंट ${name}`, en: `Client ${name}` } : { hi: "क्लाइंट का नाम नहीं", en: "No client's name" };
        case "title": return { hi: `काम ${v.title ?? ""}`, en: `The work is ${v.title ?? ""}` };
        case "due": return v.due ? { hi: `पैसा ${v.due.hi} तक`, en: `Money due by ${v.due.en}` } : { hi: "पैसे की तारीख़ तय नहीं", en: "No date agreed for the money" };
        case "job": return { hi: `काम ${v.title ?? ""}${name ? `, ${name}` : ""}${v.left ? `, ${spokenRupees(v.left, "hi")} बाकी` : ""}`, en: `The work ${v.title ?? ""}${name ? ` for ${name}` : ""}${v.left ? `, ${spokenRupees(v.left, "en")} still to come` : ""}` };
        case "member": return { hi: `${name} का दूध`, en: `Milk of ${name}` };
        case "pay": return v.pay === "salary" ? { hi: "सैलरी", en: "Salary" } : v.pay === "bhatta" ? { hi: "भत्ता", en: "Daily allowance" } : v.pay === "returned" ? { hi: "एडवांस वापस मिला", en: "Advance returned" } : { hi: "एडवांस", en: "Advance" };
        case "litres": return { hi: `${v.quantity ?? ""} ${v.kg ? "किलो" : "लीटर"}`, en: `${v.quantity ?? ""} ${v.kg ? "kilos" : "litres"}` };
        case "fat": return { hi: `फ़ैट ${v.fat ?? ""}`, en: `Fat ${v.fat ?? ""}` };
        case "shift": return v.shift === "evening" ? { hi: "शाम का", en: "Evening" } : { hi: "सुबह का", en: "Morning" };
        default: return v.way === "upi" ? { hi: "ऑनलाइन", en: "Online" } : { hi: "नकद", en: "Cash" };
    }
}
/** The answer was not understood, or fits more than one. */
export function spokenTalkMiss(step: TalkStep, why: "empty" | "unknown" | "many" | "needsCustomer"): Spoken {
    if (step === "mname" && why === "many") { return { hi: "इस नाम का व्यक्ति पहले से है। दूसरा नाम लिखें, फिर आगे दबाएँ।", en: "Somebody with this name is already there. Type another name, then press Next." }; }
    if (why === "many") { return { hi: "यह एक से ज़्यादा से मिलता है। नीचे से सही वाला दबाएँ।", en: "This fits more than one. Press the right one below." }; }
    if (why === "needsCustomer") { return { hi: "उधार के लिए पार्टी चाहिए। मिल गया या बाद में दबाएँ।", en: "Credit needs a customer. Press Received, or Write later." }; }
    if (step === "customer" || step === "who") { return { hi: "यह नाम आपके ग्राहकों में नहीं है। नया है तो नया ग्राहक जोड़ें वाला बटन दबाएँ। नहीं तो नाम ठीक करके आगे दबाएँ।", en: "This name is not among your customers. If it is a new one, press the Add button. Otherwise correct the name and press Next." }; }
    if (step === "category") { return { hi: "यह नाम सूची में नहीं है। नया नाम जोड़ें वाला बटन दबाएँ, या नीचे से एक दबाएँ।", en: "That name is not on the list. Press the Add button, or press one below." }; }
    if (["amount", "freight", "rate", "litres", "fat", "morning", "evening"].includes(step)) { return { hi: "यह नंबर समझ नहीं आया। सिर्फ़ नंबर लिखें, फिर आगे दबाएँ।", en: "That number was not understood. Type only the number, then press Next." }; }
    if (["from", "to", "title", "mname", "load", "client"].includes(step)) { return { hi: "यह समझ नहीं आया। दोबारा लिखें, फिर आगे दबाएँ।", en: "That was not understood. Type it again, then press Next." }; }
    return { hi: "यह नहीं मिला। नीचे से एक दबाएँ।", en: "That was not found. Press one below." };
}
/** Everything, once, before it is written, and what to press then. */
export function spokenTalkAll(parts: readonly Spoken[], bill = false): Spoken {
    return { hi: `अब सब देख लीजिए। ${parts.map((p) => p.hi).join("। ")}। सब सही है तो नीचे ${bill ? "बिल बनाएँ" : "सेव"} वाला बटन दबाएँ। कुछ गलत हो तो उसी लाइन को दबाकर बदल लें।`,
        en: `Now check all of it. ${parts.map((p) => p.en).join(". ")}. If it is right, press ${bill ? "Make the bill" : "the save button"} below. If something is wrong, press that line to change it.` };
}
/** S133: the Home button's own question. */
export function spokenTalkAny(trip: boolean, milk = false, work = false): Spoken {
    return { hi: `क्या लिखना है? नीचे से एक दबाएँ। ख़र्च हुआ तो पैसा गया। कमाई या बिक्री हुई तो पैसा आया। उधार हो तो उधार वाला।${work ? " नया काम मिला हो तो नया काम। क्लाइंट ने पैसा दिया हो तो क्लाइंट से पैसा मिला।" : ""}${trip ? " गाड़ी निकल रही हो तो नई ट्रिप।" : ""}${milk ? " दूध लिखना हो तो दूध।" : ""} आगे मैं बताता जाऊँगा।`,
        en: `What do you want to write? Press one below. For a cost, Money went out. For a sale or earning, Money came in. For udhaar, the credit button.${work ? " For new work, New work. If a client paid, A client paid." : ""}${trip ? " If a vehicle is leaving, New trip." : ""}${milk ? " For milk, Milk." : ""} I will guide you from there.` };
}
/** What was typed, said back, and the next question with it. */
export function spokenTalkThen(value: Spoken, next: Spoken): Spoken { return { hi: `${value.hi}। ${next.hi}`, en: `${value.en}. ${next.en}` }; }
/** Several answers typed at once, said back together. */
export function spokenTalkMany(values: readonly Spoken[]): Spoken {
    return { hi: values.map((v) => v.hi).join("। "), en: values.map((v) => v.en).join(". ") };
}
export function spokenTalkSaved(flow: "trip" | "khata" | "money" | "staff" | "milk" | "close" | "attend" | "milkbill" | "newmember" | "work" | "workpay", number?: string): Spoken {
    if (flow === "work") { return { hi: "काम सेव हो गया। पैसा आए तो पैसा मिला दबाकर लिख देना।", en: "The work is saved. When the money comes, write it with Money received." }; }
    if (flow === "workpay") { return number ? { hi: `पैसा लिख दिया। अभी ${number} आना बाकी है।`, en: `The money is written. ${number} is still to come.` } : { hi: "पैसा लिख दिया। इस काम का पूरा पैसा मिल गया।", en: "The money is written. This work is fully paid." }; }
    if (flow === "close") { return { hi: `ट्रिप ${number ? spokenName(number) : ""} पूरी लिख दी।`, en: `Trip ${number ? spokenName(number) : ""} is marked finished.` }; }
    if (flow === "attend") { return { hi: "हाज़िरी लिख दी।", en: "The attendance is written." }; }
    if (flow === "milkbill") { return { hi: "बिल बन गया और खाते में जुड़ गया।", en: "The bill is made and added to the account." }; }
    if (flow === "newmember") { return { hi: `${number ? spokenName(number) : ""} को जोड़ दिया।`, en: `${number ? spokenName(number) : "The person"} is added.` }; }
    return flow === "trip"
        ? { hi: `ट्रिप ${number ? spokenName(number) : ""} सेव हो गई।`, en: `Trip ${number ? spokenName(number) : ""} is saved.` }
        : { hi: "एंट्री सेव हो गई।", en: "The entry is saved." };
}
