/* eslint-disable @typescript-eslint/ban-ts-comment -- a word-for-word copy of the app's file; see the note below */
// @ts-nocheck - copied word for word from the app, whose compiler does not ask for a check on every list read; the app's own tests and this site's cover it.
/**
 * S149: the app's reader of a home entry (features/galla/homeSpeak.ts): "chai 20", "salary
 * aayi 50000". Change both together. Pure.
 */
import { amountIn, sentences, soundKey, type Party, type PayWay } from "./speak.ts";

export type HomeKind = "spent" | "earned" | "lent" | "gotBack" | "borrowed" | "paidBack";

export interface HomeAction { kind: HomeKind; amountPaise: number; way: PayWay; party?: Party; category?: string; note: string; text: string }
export interface HomeQuestion { problem: "amount" | "who" | "what"; text: string; amountPaise?: number }

const has = (words: readonly string[], list: readonly string[]) => words.some((w) => list.includes(w));
const UPI = ["upi", "online", "phonepe", "gpay", "paytm", "googlepay", "bank", "card", "ऑनलाइन", "यूपीआई"];
const UDHAAR = ["udhaar", "udhar", "loan", "karz", "karza", "उधार", "कर्ज"];
const GAVE = ["diya", "diye", "di", "bheja", "bheje", "दिया", "दिए", "दिये", "भेजा", "भेजे"];
const GOT = ["mila", "mile", "aaya", "aayi", "aaye", "aai", "liye", "liya", "bheje", "bheja", "मिला", "मिले", "आया", "आई", "आए", "लिए", "लिया", "भेजे", "भेजा"];
const BACK = ["wapas", "vapas", "lautaye", "lautaya", "lautai", "chukaya", "chukaye", "वापस", "लौटाए", "लौटाया", "चुकाया"];
const SPENT = ["kharcha", "kharch", "kharche", "spent", "spend", "bhara", "bhari", "khareeda", "kharida", "kharidi", "खर्च", "खर्चा", "भरा", "खरीदा", "खरीदी"];

/** What the money went on -> the seeded personal category. First match wins. */
const SPEND_KIND: ReadonlyArray<[readonly string[], string]> = [
    [["chai", "tea", "coffee", "nashta", "samosa", "snacks", "चाय", "नाश्ता"], "Food & Dining / Tea & snacks"],
    [["swiggy", "zomato", "delivery"], "Food & Dining / Food delivery"],
    [["khana", "lunch", "dinner", "breakfast", "restaurant", "hotel", "dhaba", "खाना"], "Food & Dining / Eating out"],
    [["sabzi", "sabji", "fruit", "phal", "सब्जी", "फल"], "Groceries / Vegetables & fruit"],
    [["doodh", "milk", "dahi", "दूध"], "Groceries / Milk & dairy"],
    [["ration", "kirana", "grocery", "atta", "chawal", "rashan", "राशन", "किराना"], "Groceries"],
    [["petrol", "diesel", "fuel", "पेट्रोल", "डीजल"], "Transport / Fuel"],
    [["auto", "rickshaw", "ola", "uber", "rapido", "taxi", "cab", "ऑटो"], "Transport / Auto & taxi"],
    [["bus", "metro", "बस", "मेट्रो"], "Transport / Bus & metro"],
    [["train", "rail", "ट्रेन"], "Transport / Train"],
    [["kiraya", "rent", "किराया"], "Home / Rent"],
    [["bijli", "electricity", "light", "बिजली"], "Utilities / Electricity"],
    [["recharge", "mobile", "रिचार्ज"], "Utilities / Mobile recharge"],
    [["wifi", "internet", "broadband"], "Utilities / Internet"],
    [["gas", "cylinder", "गैस"], "Utilities / Gas"],
    [["dawai", "dawa", "medicine", "medical", "दवाई", "दवा"], "Health / Medicine"],
    [["doctor", "daktar", "clinic", "डॉक्टर"], "Health / Doctor"],
    [["gym"], "Health / Gym & fitness"],
    [["fees", "fee", "tuition", "coaching", "फीस"], "Education / Tuition & fees"],
    [["book", "books", "kitab", "kitaab", "किताब"], "Education / Books"],
    [["copy", "pen", "stationery"], "Education / Stationery"],
    [["hostel", "mess", "हॉस्टल"], "Education / Hostel & mess"],
    [["kapde", "kapda", "shirt", "jeans", "clothes", "कपड़े", "कपडे"], "Shopping / Clothing"],
    [["joote", "chappal", "shoes", "जूते"], "Shopping / Footwear"],
    [["movie", "film", "picture", "netflix", "फिल्म"], "Entertainment / Movies"],
    [["emi", "ईएमआई"], "Financial / Loan EMI"],
    [["gift", "tohfa", "तोहफा"], "Social / Gifts"],
];

const EARN_KIND: ReadonlyArray<[readonly string[], string]> = [
    [["bonus", "बोनस"], "Salary / Bonus"],
    [["salary", "tankha", "tankhwah", "pagar", "वेतन", "तनख्वाह", "पगार", "सैलरी"], "Salary"],
    [["pocket", "jeb", "जेब"], "Family / Pocket money"],
    [["papa", "pitaji", "father", "पापा", "पिताजी"], "Family / Father"],
    [["mummy", "maa", "mother", "मम्मी", "माँ"], "Family / Mother"],
    [["bhai", "bhaiya", "brother", "भाई", "भैया"], "Family / Brother"],
    /* S147: a homemaker's money comes from the spouse, a retired person's is a pension. */
    [["pati", "husband", "patni", "wife", "पति", "पत्नी"], "Family / Spouse"],
    [["behen", "bahan", "didi", "sister", "बहन", "दीदी"], "Family / Sister"],
    [["pension", "पेंशन"], "Pension / Monthly pension"],
    [["scholarship", "छात्रवृत्ति"], "Scholarship"],
    [["freelance", "project", "client"], "Freelance / Project"],
    [["cashback", "कैशबैक"], "Refunds / Cashback"],
    [["refund", "रिफंड"], "Refunds"],
    [["interest", "byaj", "ब्याज"], "Investments / Interest"],
];

const EARN_WORDS = EARN_KIND.flatMap(([w]) => w);

function findParty(words: readonly string[], people: readonly Party[]): { party: Party; at: number } | null {
    for (let i = 0; i < words.length; i += 1) {
        const key = soundKey(words[i]);
        if (key.length < 2) { continue; }
        const match = people.find((p) => p.name.split(/\s+/).some((part) => soundKey(part) === key));
        if (match) { return { party: match, at: i }; }
    }
    return null;
}

export function parseHomeSentence(sentence: string, people: readonly Party[]): HomeAction | HomeQuestion {
    const words = sentence.split(/\s+/).filter(Boolean);
    const amount = amountIn(words);
    if (!amount) { return { problem: "amount", text: sentence }; }
    const amountPaise = amount.paise;
    const way: PayWay = has(words, UPI) ? "upi" : "cash";
    const base = { amountPaise, way, note: sentence, text: sentence };
    const person = findParty(words, people);

    /* S147: rent that came in is income; "kiraya 8000" alone stays the rent a person pays. */
    const rentIn = has(words, ["kiraya", "rent", "किराया"]) && has(words, GOT) && !has(words, SPENT);
    const earn: readonly [readonly string[], string] | undefined = rentIn ? [[], "Rental income"] : EARN_KIND.find(([keys]) => has(words, keys));
    if (person) {
        const by = words[person.at + 1];
        const toThem = by === "ko" || by === "को";
        const fromThem = by === "ne" || by === "ने" || by === "se" || by === "से";
        if (toThem && has(words, BACK)) { return { ...base, kind: "paidBack", party: person.party }; }
        if (fromThem && has(words, BACK)) { return { ...base, kind: "gotBack", party: person.party }; }
        if (fromThem && (has(words, UDHAAR) || has(words, ["liye", "liya", "लिए", "लिया"]))) { return { ...base, kind: "borrowed", party: person.party }; }
        if (toThem && (has(words, UDHAAR) || has(words, GAVE))) { return { ...base, kind: "lent", party: person.party }; }
        // "Rahul ne 300 diye" is Rahul paying back - unless it names income ("Papa ne pocket money bheji").
        if (fromThem && has(words, GOT) && !earn) { return { ...base, kind: "gotBack", party: person.party }; }
    }
    // Money in: salary, pocket money, papa ne bheje...
    if (earn && (has(words, GOT) || has(words, ["ne", "ने"]) || !has(words, SPENT))) {
        return { ...base, kind: "earned", category: earn[1] };
    }
    const spend = SPEND_KIND.find(([keys]) => has(words, keys));
    if (spend) { return { ...base, kind: "spent", category: spend[1] }; }
    if (has(words, SPENT)) { return { ...base, kind: "spent", category: "Other Expense" }; }
    if (has(words, UDHAAR) || (has(words, ["ko", "को", "ne", "ने", "se", "से"]) && (has(words, GAVE) || has(words, GOT)))) {
        return { problem: "who", text: sentence, amountPaise };
    }
    if (has(words, GOT) && !has(words, EARN_WORDS)) { return { ...base, kind: "earned", category: "Other Income" }; }
    return { problem: "what", text: sentence, amountPaise };
}

export function parseHomeSpeech(text: string, people: readonly Party[]): Array<HomeAction | HomeQuestion> {
    return sentences(text).map((s) => parseHomeSentence(s, people));
}

export const isHomeAction = (x: HomeAction | HomeQuestion): x is HomeAction => "kind" in x;
