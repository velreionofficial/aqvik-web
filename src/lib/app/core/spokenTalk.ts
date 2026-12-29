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
    const few = (extra.names ?? []).slice(0, 4).map(spokenCategory);
    const hello: Spoken = extra.first ? { hi: "मैं एक-एक करके पूछूँगा, आप बोलकर या लिखकर बताइए। ", en: "I will ask one thing at a time. Say it or type it. " } : { hi: "", en: "" };
    const q: Record<TalkStep, Spoken> = {
        day: extra.flow === "close" ? { hi: "ट्रिप किस तारीख़ को पूरी हुई? आज, कल, या तारीख़ बोलें।", en: "On which date did the trip finish? Say today, yesterday, or the date." } : extra.trip === false
            ? { hi: "कब का है? अभी का हो तो अभी बोलें। नहीं तो आज, कल या तारीख़ बोलें, चाहें तो समय भी।", en: "When was it? If it is just now, say now. Otherwise say today, yesterday or the date, and the time if you like." }
            : { hi: "किस तारीख़ की है? आज, कल, या तारीख़ बोलें।", en: "Which date is it? Say today, yesterday, or the date." },
        side: { hi: "पैसा आया है, या गया है?", en: "Did money come in, or go out?" },
        category: extra.side === "in"
            ? { hi: `यह पैसा किस चीज़ का आया? नीचे से चुनें या बोलें${few.length ? `, जैसे ${few.map((n) => n.hi).join(", ")}` : ""}। सूची में न हो तो बोलें: नया, और उसका नाम।`, en: `What was the money for? Choose below or say it${few.length ? `, for example ${few.map((n) => n.en).join(", ")}` : ""}. If it is not on the list, say: new, and its name.` }
            : { hi: `यह ख़र्च किस चीज़ का है? नीचे से चुनें या बोलें${few.length ? `, जैसे ${few.map((n) => n.hi).join(", ")}` : ""}। सूची में न हो तो बोलें: नया, और उसका नाम।`, en: `What was it spent on? Choose below or say it${few.length ? `, for example ${few.map((n) => n.en).join(", ")}` : ""}. If it is not on the list, say: new, and its name.` },
        truck: { hi: "यह ख़र्च किस गाड़ी का है? आख़िरी चार नंबर बोलें। किसी गाड़ी का नहीं तो नहीं बोलें।", en: "Which vehicle is this cost for? Say its last four digits, or say no." },
        vehicle: { hi: "कौन सी गाड़ी? गाड़ी के आख़िरी चार नंबर बोलें।", en: "Which vehicle? Say the last four digits of its number." },
        from: { hi: "गाड़ी कहाँ से चली?", en: "Where does the trip start from?" },
        to: { hi: "कहाँ तक जाना है?", en: "Where does it go to?" },
        customer: { hi: "माल किस पार्टी का है? नाम बोलें। कोई नहीं तो नहीं बोलें।", en: "Whose load is it? Say the customer's name, or say no." },
        load: { hi: "कौन सा माल है और कितना? जैसे, तीस टन गिट्टी। नहीं पता तो नहीं बोलें।", en: "What is the load and how much? For example, thirty ton stone chips. If not known, say no." },
        freight: { hi: "भाड़ा कितना तय हुआ? तय नहीं तो बाद में बोलें।", en: "How much is the freight? If it is not fixed yet, say later." },
        mode: extra.credit
            ? { hi: "भाड़ा मिल गया, पार्टी पर उधार है, या बाद में लिखना है?", en: "Is the freight received, on credit with the customer, or to be written later?" }
            : { hi: "भाड़ा मिल गया, या बाद में लिखना है?", en: "Is the freight received, or to be written later?" },
        driver: extra.driver
            ? { hi: `ड्राइवर ${spokenName(extra.driver)} है? हाँ बोलें, या दूसरा नाम बोलें।`, en: `Is the driver ${spokenName(extra.driver)}? Say yes, or say another name.` }
            : { hi: "ड्राइवर कौन है? नाम बोलें। कोई नहीं तो नहीं बोलें।", en: "Who is the driver? Say the name, or say no." },
        who: { hi: "किस ग्राहक की एंट्री है? नाम बोलें।", en: "Which customer is it for? Say the name." },
        worker: extra.flow === "attend" ? { hi: "किसकी हाज़िरी लिखनी है? नाम बोलें।", en: "Whose attendance is it? Say the name." } : { hi: "किस ड्राइवर या स्टाफ़ का पैसा है? नाम बोलें।", en: "Which driver or worker is the money for? Say the name." },
        kind: { hi: "गाय का दूध, या भैंस का?", en: "Cow's milk, or buffalo's?" },
        which: { hi: "कौन सी ट्रिप पूरी हुई? गाड़ी के आख़िरी चार नंबर बोलें।", en: "Which trip is finished? Say the last four digits of its vehicle." },
        mark: { hi: `${extra.worker ? `${spokenName(extra.worker)} ` : ""}आए थे, छुट्टी पर थे, या आधा दिन?`, en: `Was ${extra.worker ? spokenName(extra.worker) : "this person"} present, absent, or there for half a day?` },
        mname: { hi: "नए व्यक्ति का नाम क्या है?", en: "What is the new person's name?" },
        deals: { hi: `${extra.name ? `${spokenName(extra.name)} को ` : ""}आप दूध बेचते हैं, या उनसे ख़रीदते हैं?`, en: `Do you sell milk to ${extra.name ? spokenName(extra.name) : "them"}, or buy it from them?` },
        morning: { hi: "रोज़ सुबह कितना दूध? नहीं हो तो नहीं बोलें।", en: "How much milk every morning? If none, say no." },
        evening: { hi: "रोज़ शाम को कितना दूध? नहीं हो तो नहीं बोलें।", en: "How much milk every evening? If none, say no." },
        rate: { hi: "एक लीटर का भाव कितने रुपये?", en: "What is the rate for one litre, in rupees?" },
        pay: extra.worker
            ? { hi: `${spokenName(extra.worker)} को किस नाम से दिया? एडवांस, सैलरी, या भत्ता? उन्होंने एडवांस लौटाया हो तो वापस बोलें।`, en: `What did you give ${spokenName(extra.worker)} it as? Advance, salary, or daily allowance? If they gave an advance back, say returned.` }
            : { hi: "किस नाम से दिया? एडवांस, सैलरी, या भत्ता?", en: "What was it given as? Advance, salary, or daily allowance?" },
        member: extra.flow === "milkbill" ? { hi: "किसका बिल बनाना है? नाम बोलें।", en: "Whose bill is it? Say the name." } : { hi: "किसका दूध लिखना है? नाम बोलें।", en: "Whose milk is it? Say the name." },
        litres: extra.usual
            ? { hi: `कितना दूध? रोज़ का ${extra.usual} ${extra.kg ? "किलो" : "लीटर"} है। उतना ही हो तो हाँ बोलें, नहीं तो मात्रा बोलें।`, en: `How much milk? The usual is ${extra.usual} ${extra.kg ? "kilos" : "litres"}. Say yes for the same, or say the quantity.` }
            : { hi: `कितना दूध? जैसे: दो ${extra.kg ? "किलो" : "लीटर"}, या डेढ़।`, en: `How much milk? For example: two ${extra.kg ? "kilos" : "litres"}, or one and a half.` },
        fat: extra.usualFat
            ? { hi: `फ़ैट कितना आया? रोज़ का ${extra.usualFat} है। वही हो तो हाँ बोलें।`, en: `What was the fat? The usual is ${extra.usualFat}. Say yes for the same.` }
            : { hi: "फ़ैट कितना आया? जैसे: चार पॉइंट पाँच।", en: "What was the fat? For example: four point five." },
        client: { hi: "काम किस क्लाइंट का है? नाम बोलें। नहीं बताना हो तो बोलें: कोई नहीं।", en: "Which client is the work for? Say the name, or say none." },
        title: { hi: "काम क्या है? जैसे: वेबसाइट, या लोगो डिज़ाइन।", en: "What is the work? For example: website, or logo design." },
        due: { hi: "पैसा कब तक आना है? जैसे: पंद्रह दिन, या दस तारीख़। तय न हो तो बोलें: नहीं।", en: "When should the money come? For example: fifteen days, or the tenth. If nothing is agreed, say no." },
        job: { hi: "किस काम का पैसा आया? क्लाइंट का या काम का नाम बोलें।", en: "Which job did the money come for? Say the client or the work." },
        shift: { hi: "सुबह का दूध है, या शाम का?", en: "Is it the morning milk, or the evening milk?" },
        what: extra.personal
            ? { hi: `${extra.who ? `${spokenName(extra.who)} के साथ ` : ""}क्या हुआ? आपने उधार दिया, उनसे पैसा वापस मिला, आपने उनसे उधार लिया, या आपने उनका उधार चुकाया?`, en: `What happened${extra.who ? ` with ${spokenName(extra.who)}` : ""}? You gave credit, you got money back, you took a loan from them, or you repaid them?` }
            : extra.who
            ? { hi: `${spokenName(extra.who)} को उधार दिया, या उनसे पैसा मिला?`, en: `Did you give ${spokenName(extra.who)} credit, or did you receive money from them?` }
            : { hi: "उधार दिया, या पैसा मिला?", en: "Did you give credit, or receive money?" },
        amount: { hi: "कितने रुपये?", en: "How many rupees?" },
        way: extra.side === "out" ? { hi: "नकद दिया या ऑनलाइन?", en: "Did you pay in cash or online?" } : { hi: "नकद मिला या ऑनलाइन?", en: "Was it cash or online?" },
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
/** Said back after every answer: the owner hears it before the next question. */
export function spokenTalkHeard(value: Spoken): Spoken {
    return { hi: `${value.hi}। सही है? हाँ या नहीं बोलें।`, en: `${value.en}. Is that right? Say yes or no.` };
}
/** The answer was not understood, or fits more than one. */
export function spokenTalkMiss(step: TalkStep, why: "empty" | "unknown" | "many" | "needsCustomer"): Spoken {
    if (step === "mname" && why === "many") { return { hi: "इस नाम का व्यक्ति पहले से है। दूसरा नाम बोलें।", en: "Somebody with this name is already there. Say another name." }; }
    if (why === "many") { return { hi: "यह एक से ज़्यादा से मिलता है। स्क्रीन पर एक चुनें, या पूरा नाम बोलें।", en: "This fits more than one. Choose one on the screen, or say the full name." }; }
    if (why === "needsCustomer") { return { hi: "उधार के लिए पार्टी का नाम चाहिए। मिल गया या बाद में बोलें।", en: "Credit needs a customer. Say received, or later." }; }
    if (step === "which") { return { hi: "यह ट्रिप नहीं मिली। गाड़ी का नंबर फिर से बोलें, या स्क्रीन पर चुनें।", en: "That trip was not found. Say the vehicle's number again, or choose on the screen." }; }
    if (step === "job") { return { hi: "यह काम नहीं मिला। क्लाइंट का नाम फिर से बोलें, या स्क्रीन पर चुनें।", en: "That job was not found. Say the client's name again, or choose on the screen." }; }
    if (step === "due") { return { hi: "समझ नहीं आया। बोलें: सात दिन, एक महीना, या नहीं।", en: "I did not understand. Say: seven days, one month, or no." }; }
    if (step === "worker" || step === "member") { return { hi: "यह नाम नहीं मिला। फिर से बोलें, या स्क्रीन पर चुनें।", en: "That name was not found. Say it again, or choose on the screen." }; }
    if (step === "customer" || step === "who") { return { hi: "यह नाम आपके ग्राहकों में नहीं है। फिर से बोलें, या स्क्रीन पर नया ग्राहक जोड़ें।", en: "This name is not among your customers. Say it again, or add a new customer on the screen." }; }
    if (step === "category") { return { hi: "यह नाम सूची में नहीं मिला। नीचे से चुनें, फिर से बोलें, या बोलें: नया, और उसका नाम।", en: "That name is not on the list. Choose below, say it again, or say: new, and its name." }; }
    if (step === "side") { return { hi: "समझ नहीं आया। बोलें: आया, या गया।", en: "I did not understand. Say: came in, or went out." }; }
    if (step === "vehicle" || step === "truck") { return { hi: "यह गाड़ी नहीं मिली। फिर से नंबर बोलें, या स्क्रीन पर चुनें।", en: "That vehicle was not found. Say the number again, or choose on the screen." }; }
    return { hi: "समझ नहीं आया। फिर से बोलें।", en: "I did not understand. Please say it again." };
}
/** Everything, once, before it is written; each with its number, so "the third is wrong" can be said. */
export function spokenTalkAll(parts: readonly Spoken[]): Spoken {
    return { hi: `सब सुन लीजिए। ${parts.map((p, i) => `${i + 1}: ${p.hi}`).join("। ")}। सही है तो हाँ बोलें। कुछ गलत हो तो उसका नंबर बोलें, जैसे: तीसरा गलत है।`,
        en: `Here is all of it. ${parts.map((p, i) => `${i + 1}: ${p.en}`).join(". ")}. If it is right, say yes. If something is wrong, say its number, for example: the third is wrong.` };
}
/** S133: the Home button's own question, and what is said when the answer does not say what to write. */
export function spokenTalkAny(trip: boolean, milk = false, work = false): Spoken {
    if (work) { return { hi: "बताइए, क्या लिखना है? जैसे: नया काम। या: राहुल से पाँच हज़ार मिले। या: पाँच सौ रुपये ख़र्च, इंटरनेट का। जितना याद हो एक साथ बोल दें, बाकी मैं पूछ लूँगा।", en: "Tell me what to write. For example: new work. Or: received five thousand from Rahul. Or: five hundred rupees spent on internet. Say as much as you remember; I will ask for the rest." }; }
    return { hi: `बताइए, क्या लिखना है? जैसे: पाँच सौ रुपये ख़र्च, चाय का। या: रमेश को दो हज़ार उधार दिया।${trip ? " या: नई ट्रिप। या: ड्राइवर को एडवांस। या: ट्रिप पूरी हुई।" : ""}${milk ? " या: रमेश का दो लीटर दूध। या: रमेश का बिल बनाओ।" : ""} जितना याद हो एक साथ बोल दें, बाक़ी मैं पूछ लूँगा।`,
        en: `Tell me what to write. For example: five hundred rupees spent on tea. Or: gave Ramesh two thousand on credit.${trip ? " Or: a new trip. Or: an advance to the driver. Or: a trip is finished." : ""}${milk ? " Or: two litres of milk for Ramesh. Or: make the bill of Ramesh." : ""} Say as much as you remember; I will ask for the rest.` };
}
export function spokenTalkAnyMiss(): Spoken {
    return { hi: "समझ नहीं आया कि क्या लिखना है। बोलें: पैसा आया, पैसा गया, या उधार। या नीचे से चुनें।", en: "I could not tell what to write. Say: money came in, money went out, or credit. Or choose below." };
}
/** Several answers heard at once, said back together. */
export function spokenTalkMany(values: readonly Spoken[]): Spoken {
    return { hi: values.map((v) => v.hi).join("। "), en: values.map((v) => v.en).join(". ") };
}
export function spokenTalkSaved(flow: "trip" | "khata" | "money" | "staff" | "milk" | "close" | "attend" | "milkbill" | "newmember" | "work" | "workpay", number?: string): Spoken {
    if (flow === "work") { return { hi: "काम सेव हो गया। पैसा आए तो बता देना।", en: "The work is saved. Tell me when the money comes." }; }
    if (flow === "workpay") { return number ? { hi: `पैसा लिख दिया। अभी ${number} आना बाकी है।`, en: `The money is written. ${number} is still to come.` } : { hi: "पैसा लिख दिया। इस काम का पूरा पैसा मिल गया।", en: "The money is written. This work is fully paid." }; }
    if (flow === "close") { return { hi: `ट्रिप ${number ? spokenName(number) : ""} पूरी लिख दी।`, en: `Trip ${number ? spokenName(number) : ""} is marked finished.` }; }
    if (flow === "attend") { return { hi: "हाज़िरी लिख दी।", en: "The attendance is written." }; }
    if (flow === "milkbill") { return { hi: "बिल बन गया और खाते में जुड़ गया।", en: "The bill is made and added to the account." }; }
    if (flow === "newmember") { return { hi: `${number ? spokenName(number) : ""} को जोड़ दिया।`, en: `${number ? spokenName(number) : "The person"} is added.` }; }
    return flow === "trip"
        ? { hi: `ट्रिप ${number ? spokenName(number) : ""} सेव हो गई।`, en: `Trip ${number ? spokenName(number) : ""} is saved.` }
        : { hi: "एंट्री सेव हो गई।", en: "The entry is saved." };
}
