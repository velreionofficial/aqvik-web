/* eslint-disable @typescript-eslint/ban-ts-comment -- a word-for-word copy of the app's file; see the note below */
// @ts-nocheck - copied word for word from the app, whose compiler does not ask for a check on every list read; the app's own tests and this site's cover it.
/**
 * S129: the app's reader of spoken and typed entries (its features/galla/speak.ts),
 * copied so the website understands the same words the phone does. Change both
 * together. Pure.
 */
/* The website's copy: the two tag helpers the app imports, written out, so this file stands alone. */
const withBook = (_tags: undefined, _book: "shop"): string[] => ["book:shop"];
const withCustomer = (tags: string[] | undefined, id: string): string[] => [...(tags ?? []), `cust:${id}`];

export type SpeakKind = "sale" | "udhaarGiven" | "udhaarBack" | "supplierPaid" | "supplierCredit" | "expense";
export type PayWay = "cash" | "upi";

export interface Party { id: string; name: string }

export interface SpeakAction {
    kind: SpeakKind;
    amountPaise: number;
    way: PayWay;
    party?: Party;
    /** For an expense: the shop expense sub-category name to use. */
    expenseCategory?: string;
    note: string;
    text: string;
    /** S128: more than one person has this name: one of them is chosen before it is written. */
    partyChoices?: Party[];
}

export type SpeakProblem = "amount" | "who" | "what";
export interface SpeakQuestion { problem: SpeakProblem; text: string; amountPaise?: number; /** S128: the name that matched nobody, as said, to add as a new customer. */ name?: string }

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

/** Devanagari digits to ASCII, lower case, nukta dropped. */
export function normaliseSpeech(text: string): string {
    return text
        .replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)))
        .replace(/़/g, "")
        .toLowerCase();
}

/* A rough Devanagari -> Latin reading, enough to match "रमेश" to "Ramesh". */
const CONS: Record<string, string> = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n", "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
    "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
    "ष": "sh", "स": "s", "ह": "h", "ळ": "l", "क़": "k", "ख़": "kh", "ग़": "g", "ज़": "z", "फ़": "f", "ड़": "r", "ढ़": "rh",
};
const VOWELS: Record<string, string> = {
    "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo", "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au",
};
const MATRAS: Record<string, string> = {
    "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri", "े": "e", "ै": "ai",
    "ो": "o", "ौ": "au", "ं": "n", "ँ": "n", "ः": "h",
};

export function transliterate(text: string): string {
    let out = "";
    const chars = [...text];
    for (let i = 0; i < chars.length; i += 1) {
        const c = chars[i];
        if (CONS[c] !== undefined) {
            out += CONS[c];
            const next = chars[i + 1];
            if (next === "्") { i += 1; continue; }          // virama: no vowel
            if (next !== undefined && MATRAS[next] !== undefined) { continue; }
            // Inherent "a", dropped at the end of a word (रमेश -> ramesh, not ramesha).
            const end = next === undefined || !/[ऀ-ॿ]/.test(next);
            if (!end) { out += "a"; }
        } else if (VOWELS[c] !== undefined) { out += VOWELS[c]; }
        else if (MATRAS[c] !== undefined) { out += MATRAS[c]; }
        else { out += c; }
    }
    return out;
}

/** Sound-alike key: Ramesh / Rames / रमेश / Rameshji all meet. */
export function soundKey(word: string): string {
    const latin = transliterate(normaliseSpeech(word)).replace(/[^a-z]/g, "").replace(/ji$/, "");
    if (!latin) { return ""; }
    return latin
        .replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u")
        .replace(/sh/g, "s").replace(/ph/g, "f").replace(/w/g, "v").replace(/z/g, "j")
        .replace(/([bcdghjkt])h/g, "$1")
        .replace(/(.)\1+/g, "$1")
        .replace(/(?!^)[aeiou]/g, "");
}

const UNITS: Record<string, number> = {
    ek: 1, "एक": 1, do: 2, "दो": 2, teen: 3, tin: 3, "तीन": 3, char: 4, chaar: 4, "चार": 4, panch: 5, paanch: 5, "पांच": 5, "पाँच": 5,
    chhe: 6, che: 6, chah: 6, "छह": 6, "छः": 6, saat: 7, sat: 7, "सात": 7, aath: 8, "आठ": 8, nau: 9, "नौ": 9, das: 10, "दस": 10,
    bees: 20, bis: 20, "बीस": 20, tees: 30, "तीस": 30, chalis: 40, "चालीस": 40, pachas: 50, "पचास": 50, saath: 60, "साठ": 60,
    sattar: 70, "सत्तर": 70, assi: 80, "अस्सी": 80, nabbe: 90, "नब्बे": 90, dedh: 1.5, "डेढ़": 1.5, "डेढ": 1.5, dhai: 2.5, "ढाई": 2.5,
};
/* S135: eleven to ninety-nine as they are said, so "ikattis hazaar" is 31,000. */
const TEENS: Record<string, number> = { gyarah: 11, gyara: 11, "ग्यारह": 11, barah: 12, "बारह": 12, terah: 13, "तेरह": 13, chaudah: 14, "चौदह": 14, pandrah: 15, pandra: 15, "पंद्रह": 15, "पन्द्रह": 15, solah: 16, "सोलह": 16, satrah: 17, satra: 17, "सत्रह": 17, atharah: 18, athara: 18, "अठारह": 18, unnees: 19, unnis: 19, "उन्नीस": 19, ikkees: 21, ikkis: 21, "इक्कीस": 21, baees: 22, bais: 22, "बाईस": 22, teis: 23, teees: 23, "तेईस": 23, chaubees: 24, chaubis: 24, "चौबीस": 24, pachees: 25, pachis: 25, pacchis: 25, "पच्चीस": 25, chhabbees: 26, chabbis: 26, chhabbis: 26, "छब्बीस": 26, sattaees: 27, sattais: 27, "सत्ताईस": 27, atthaees: 28, atthais: 28, "अट्ठाईस": 28, untees: 29, untis: 29, "उनतीस": 29, ikattees: 31, ikattis: 31, iktis: 31, "इकतीस": 31, battees: 32, battis: 32, "बत्तीस": 32, taintees: 33, taintis: 33, "तैंतीस": 33, chauntees: 34, chauntis: 34, "चौंतीस": 34, paintees: 35, paintis: 35, "पैंतीस": 35, chhattees: 36, chhattis: 36, chattis: 36, "छत्तीस": 36, saintees: 37, saintis: 37, "सैंतीस": 37, adtees: 38, adtis: 38, "अड़तीस": 38, "अडतीस": 38, untalis: 39, untaalis: 39, "उनतालीस": 39, iktalis: 41, iktaalis: 41, "इकतालीस": 41, bayalis: 42, bayaalis: 42, "बयालीस": 42, taintalis: 43, taintaalis: 43, "तैंतालीस": 43, chavalis: 44, chauvalis: 44, "चवालीस": 44, paintalis: 45, paintaalis: 45, "पैंतालीस": 45, chhiyalis: 46, chiyalis: 46, "छियालीस": 46, saintalis: 47, saintaalis: 47, "सैंतालीस": 47, adtalis: 48, adtaalis: 48, "अड़तालीस": 48, "अडतालीस": 48, unchas: 49, unchaas: 49, "उनचास": 49, ikyavan: 51, ikyawan: 51, "इक्यावन": 51, bavan: 52, baawan: 52, bawan: 52, "बावन": 52, tirpan: 53, tirepan: 53, "तिरपन": 53, chauvan: 54, chauwan: 54, "चौवन": 54, pachpan: 55, "पचपन": 55, chhappan: 56, chappan: 56, "छप्पन": 56, sattavan: 57, sattawan: 57, "सत्तावन": 57, atthavan: 58, atthawan: 58, "अट्ठावन": 58, unsath: 59, unsaath: 59, "उनसठ": 59, iksath: 61, iksaath: 61, "इकसठ": 61, basath: 62, baasath: 62, "बासठ": 62, tirsath: 63, tirsaath: 63, "तिरसठ": 63, chaunsath: 64, chausath: 64, "चौंसठ": 64, painsath: 65, paisath: 65, "पैंसठ": 65, chhiyasath: 66, chiyasath: 66, "छियासठ": 66, sadsath: 67, sarsath: 67, "सड़सठ": 67, "सडसठ": 67, adsath: 68, arsath: 68, "अड़सठ": 68, "अडसठ": 68, unhattar: 69, unhatar: 69, "उनहत्तर": 69, ikhattar: 71, ikhatar: 71, "इकहत्तर": 71, bahattar: 72, bahatar: 72, "बहत्तर": 72, tihattar: 73, tihatar: 73, "तिहत्तर": 73, chauhattar: 74, chauhatar: 74, "चौहत्तर": 74, pachhattar: 75, pachattar: 75, "पचहत्तर": 75, chhihattar: 76, chihattar: 76, "छिहत्तर": 76, satattar: 77, satahattar: 77, "सतहत्तर": 77, athattar: 78, athahattar: 78, "अठहत्तर": 78, unasi: 79, unaasi: 79, "उनासी": 79, ikyasi: 81, ikyaasi: 81, "इक्यासी": 81, bayasi: 82, bayaasi: 82, "बयासी": 82, tirasi: 83, tiraasi: 83, "तिरासी": 83, chaurasi: 84, chauraasi: 84, "चौरासी": 84, pachasi: 85, pachaasi: 85, "पचासी": 85, chhiyasi: 86, chiyasi: 86, "छियासी": 86, sattasi: 87, sattaasi: 87, "सत्तासी": 87, atthasi: 88, atthaasi: 88, "अट्ठासी": 88, navasi: 89, nawasi: 89, "नवासी": 89, ikyanve: 91, ikyanave: 91, "इक्यानवे": 91, banve: 92, baanve: 92, "बानवे": 92, tiranve: 93, tiranave: 93, "तिरानवे": 93, chauranve: 94, chauranave: 94, "चौरानवे": 94, pachanve: 95, pachanave: 95, "पचानवे": 95, chhiyanve: 96, chiyanve: 96, "छियानवे": 96, sattanve: 97, sattanave: 97, "सत्तानवे": 97, atthanve: 98, atthanave: 98, "अट्ठानवे": 98, ninyanve: 99, ninyanave: 99, "निन्यानवे": 99 };
const SCALES: Record<string, number> = {
    sau: 100, so: 100, "सौ": 100, hazaar: 1000, hazar: 1000, hajar: 1000, hajaar: 1000, "हजार": 1000, k: 1000, thousand: 1000,
    lakh: 100000, lac: 100000, "लाख": 100000, hundred: 100,
};

/** The first amount said, in paise: "1,200", "250.50", "2k", "2 hazaar", "do sau", "dedh sau", "5 सौ". */
export function amountIn(words: readonly string[]): { paise: number; at: number; /** S128: how many words the amount took. */ used: number } | null {
    for (let i = 0; i < words.length; i += 1) {
        const w = words[i].replace(/^rs\.?|^₹|\/-$|rupay[ea]?$|rupees?$|रुपय[ेा]$/g, "");
        let value: number | null = null;
        let used = 1;
        const glued = /^(\d+(?:\.\d{1,2})?)(k)$/.exec(w);
        if (glued) { value = Number(glued[1]) * 1000; }
        else if (/^\d[\d,]*(\.\d{1,2})?$/.test(w)) { value = Number(w.replace(/,/g, "")); }
        else if (UNITS[w] !== undefined) { value = UNITS[w]; }
        else if (TEENS[w] !== undefined) { value = TEENS[w]; }
        if (value === null || !Number.isFinite(value)) { continue; }
        // "2 hazaar 500", "do sau", "dedh lakh"
        while (i + used < words.length && SCALES[words[i + used]] !== undefined) { value *= SCALES[words[i + used]]; used += 1; }
        const rest = words[i + used];
        if (rest !== undefined && /^\d+$/.test(rest) && value >= 1000 && Number(rest) < 1000) { value += Number(rest); used += 1; }
        const paise = Math.round(value * 100);
        if (paise > 0) { return { paise, at: i, used }; }
    }
    return null;
}

export const has = (words: readonly string[], list: readonly string[]) => words.some((w) => list.includes(w));

export const SALE = ["bikri", "bechi", "becha", "beche", "bika", "sale", "sell", "sold", "बिक्री", "बेचा", "बेची", "बिका", "बेचे"];
export const UDHAAR = ["udhaar", "udhar", "udhaari", "baaki", "baki", "credit", "उधार", "बाकी", "बकाया"];
export const PAID_TO = ["diya", "diye", "di", "payment", "bheja", "bheje", "chukaya", "दिया", "दिए", "दिये", "भेजा", "चुकाया"];
export const PAID_US = ["diye", "diya", "di", "jama", "wapas", "lautaye", "mila", "mile", "aaya", "aaye", "दिए", "दिया", "दिये", "जमा", "वापस", "मिला", "मिले", "आया", "आए"];
export const EXPENSE = ["kharcha", "kharch", "kharche", "expense", "खर्च", "खर्चा", "खर्चे"];
const GOODS_WORDS = ["maal", "mal", "saman", "samaan", "stock", "माल", "सामान"] as const;
export const GOODS: readonly string[] = GOODS_WORDS;
export const UPI = ["upi", "online", "phonepe", "gpay", "paytm", "googlepay", "bank", "ऑनलाइन", "यूपीआई"];

/** What an expense was for -> the seeded shop sub-category. */
export const EXPENSE_KIND: ReadonlyArray<[readonly string[], string]> = [
    [["bijli", "light", "electricity", "बिजली"], "Shop expenses / Electricity"],
    [["kiraya", "rent", "किराया"], "Shop expenses / Shop rent"],
    [["salary", "tankha", "tankhwah", "पगार", "तनख्वाह", "वेतन"], "Shop expenses / Staff salary"],
    [["bhada", "transport", "gaadi", "auto", "भाड़ा", "भाडा"], "Shop expenses / Goods transport"],
    [["thaili", "packing", "packaging", "polythene", "थैली"], "Shop expenses / Packaging"],
    [["repair", "marammat", "मरम्मत"], "Shop expenses / Repairs"],
    [GOODS, "Shop expenses / Stock purchase"],
];

/** A word of a name as it sounds. "Ji" counts: "Sanjay Ji" and "Sanjay Kumar" are told apart by it. */
function nameKey(word: string): string {
    const key = soundKey(word);
    if (key.length >= 2) { return key; }
    const latin = transliterate(normaliseSpeech(word)).replace(/[^a-z]/g, "");
    return latin === "ji" || latin === "jee" ? "ji" : "";
}

/**
 * S128: everybody the words could mean, the closest first. "Sanjay" with a Sanjay Ji and a Sanjay Kumar on the
 * books is both of them, and the owner is asked; "Sanjay Kumar" is only the one whose two names were said.
 */
export function partyMatches(words: readonly string[], parties: readonly Party[]): Party[] {
    const keys = new Set(words.map(nameKey).filter((k) => k !== ""));
    const scored = parties.map((p) => {
        const parts = p.name.split(/\s+/).map(nameKey).filter((k) => k !== "");
        const hit = parts.filter((k) => keys.has(k)).length;
        return { p, hit, all: hit === parts.length };
    }).filter((x) => x.hit > 0);
    const most = Math.max(0, ...scored.map((x) => x.hit));
    const best = scored.filter((x) => x.hit === most);
    /* A whole name said beats a longer name of which only a part was said. */
    const whole = best.filter((x) => x.all);
    return (whole.length > 0 ? whole : best).map((x) => x.p);
}

function findParty(words: readonly string[], parties: readonly Party[]): { party: Party; at: number; /** S128: the last word of the name as said ("Sanjay Kumar", "Ramesh ji"). */ end: number } | null {
    const party = partyMatches(words, parties)[0];
    if (!party) { return null; }
    const parts = new Set(party.name.split(/\s+/).map(nameKey).filter((k) => k !== "").concat("ji"));
    const at = words.findIndex((w) => { const k = nameKey(w); return k !== "" && k !== "ji" && parts.has(k); });
    if (at < 0) { return null; }
    let end = at;
    while (end + 1 < words.length && parts.has(nameKey(words[end + 1]))) { end += 1; }
    return { party, at, end };
}

/** Sentences of one utterance: "aur", "और", commas, full stops, "।" and new lines. */
export function sentences(text: string): string[] {
    return normaliseSpeech(text)
        // A comma inside "1,200" and a point inside "250.50" are part of the number, not a break.
        .split(/\s+(?:aur|और|phir|फिर)\s+|[;।\n]+|,(?!\d)|\.(?=\s|$)/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
}

/** S64: what a non-shop business adds - a transport owner's diesel and toll, and where its sales go. */
export interface SpeakPackOptions {
    extraExpense?: ReadonlyArray<[readonly string[], string]>;
    saleCategories?: { cash: string; upi: string };
    /** S107: words that mean money came in for this business ("fees 500", "kiraya 4000 aaya"), unless the sentence says it was spent or given. */
    saleWords?: readonly string[];
    /** S107: the group an expense goes under when nothing closer was said. "Shop expenses" for a shop; a farmer has no shop. */
    defaultExpense?: string;
    /** Which examples the page shows. */
    examples?: SpeakExamples;
}
export type SpeakExamples = "transport" | "cart" | "dairy" | "site" | "farm" | "rent" | "fees" | "kitchen" | "agent";

const PETROL = ["diesel", "petrol", "fuel", "डीजल", "पेट्रोल"];
const LABOUR = ["mazdoor", "mazdoori", "majduri", "majdoori", "labour", "mistri", "मजदूर", "मजदूरी", "मिस्त्री"];
const BOUGHT = ["kharida", "kharidi", "khareeda", "khareedi", "खरीदा", "खरीदी"];
/** Said of any business without "kharcha": nobody sells electricity over a counter. */
const COMMON_EXPENSE: ReadonlyArray<[readonly string[], string]> = [
    [["bijli", "electricity", "बिजली"], "Shop expenses / Electricity"],
    [["marammat", "repairing", "मरम्मत"], "Shop expenses / Repairs"],
];
const DAIRY_EXPENSE: ReadonlyArray<[readonly string[], string]> = [
    /* S159: the thing itself first, then the general word. */
    [["chokar", "chokker", "चोकर"], "Cattle feed / Wheat bran - chokar"],
    [["sarson", "sarso", "सरसों"], "Cattle feed / Mustard cake - sarson khalli"],
    [["binola", "kapas", "बिनौला", "कपास"], "Cattle feed / Cottonseed - binola khalli"],
    [["tisi", "alsi", "तीसी", "अलसी"], "Cattle feed / Linseed cake - tisi khalli"],
    [["jau", "jav", "जौ"], "Cattle feed / Barley flour - jau atta"],
    [["makai", "makka", "maize", "मकई", "मक्का"], "Cattle feed / Maize flour - makai atta"],
    [["chuni", "churi", "chunni", "चूनी", "चूरी"], "Cattle feed / Gram husk - chana chuni"],
    [["kapila", "कपिला"], "Cattle feed / Kapila cattle feed"],
    [["mineral", "मिनरल"], "Cattle feed / Mineral mixture"],
    [["calcium", "कैल्शियम"], "Cattle feed / Calcium & tonic"],
    [["namak", "नमक"], "Cattle feed / Cattle salt - namak"],
    [["gud", "gur", "गुड़"], "Cattle feed / Jaggery - gur"],
    [["bhusa", "भूसा"], "Cattle feed / Straw - bhusa"],
    [["khali", "khalli", "खली", "खल्ली"], "Cattle feed / Oil cake - khalli"],
    [["chara", "dana", "daana", "feed", "चारा", "दाना"], "Dairy / Cattle feed"],
    [["dawai", "dawa", "doctor", "vet", "teeka", "दवाई", "दवा", "डॉक्टर", "टीका"], "Dairy / Vet & medicine"],
    [["gaay", "bhains", "गाय", "भैंस"], "Dairy / Animal purchase"],
    [PETROL, "Vehicle / Diesel & fuel"],
    [BOUGHT, "Dairy / Milk purchase"],
];
const SITE_EXPENSE: ReadonlyArray<[readonly string[], string]> = [
    [["cement", "sariya", "saria", "balu", "ret", "gitti", "eent", "int", "tiles", "paint", ...GOODS_WORDS, "सीमेंट", "सरिया", "बालू", "रेत", "गिट्टी", "ईंट"], "Construction / Material"],
    [LABOUR, "Construction / Labour"],
    [["jcb", "mixer", "crane", "machine", "मशीन", "जेसीबी"], "Construction / Machine & tools hire"],
    [["tempo", "trolley", "tractor", "ट्रैक्टर", "टेम्पो"], "Construction / Site transport"],
    [PETROL, "Vehicle / Diesel & fuel"],
];
const FARM_EXPENSE: ReadonlyArray<[readonly string[], string]> = [
    [["beej", "seed", "seeds", "paudha", "बीज", "पौधा"], "Farming / Seeds & plants"],
    [["khaad", "khad", "urea", "dap", "gobar", "fertiliser", "fertilizer", "खाद", "यूरिया", "डीएपी"], "Farming / Fertiliser & manure"],
    [["dawai", "dawa", "spray", "keetnashak", "दवाई", "दवा", "स्प्रे", "कीटनाशक"], "Farming / Pesticide & spray"],
    [LABOUR, "Farming / Farm labour"],
    [["tractor", "jutai", "katai", "thresher", "harvester", "ट्रैक्टर", "जुताई", "कटाई", "थ्रेशर"], "Farming / Tractor & machine hire"],
    [["pani", "paani", "sinchai", "bijli", ...PETROL, "पानी", "सिंचाई", "बिजली"], "Farming / Water & diesel"],
];
const KITCHEN_EXPENSE: ReadonlyArray<[readonly string[], string]> = [
    [["sabzi", "sabji", "doodh", "atta", "chawal", "tel", "masala", "ration", "rashan", "paneer", "chicken", ...GOODS_WORDS, "सब्जी", "दूध", "आटा", "चावल", "तेल", "मसाला", "राशन", "पनीर"], "Shop expenses / Stock purchase"],
    [["gas", "cylinder", "गैस", "सिलेंडर"], "Utilities / Gas"],
    ...COMMON_EXPENSE,
];
const both = (category: string) => ({ cash: category, upi: category });
const FARE_WORDS = ["bhada", "bhaada", "freight", "sawari", "kamai", "kamaai", "भाडा", "सवारी", "कमाई"];

/** S107: how each kind of business speaks. The four written before it keep their words exactly. */
const PACK_WORDS: Readonly<Record<string, SpeakPackOptions>> = {
    dairy: { extraExpense: DAIRY_EXPENSE, saleCategories: both("Dairy / Milk sales"), saleWords: ["doodh", "milk", "ghee", "paneer", "dahi", "दूध", "घी", "पनीर", "दही"], defaultExpense: "Dairy", examples: "dairy" },
    contractor: { extraExpense: SITE_EXPENSE, saleCategories: both("Construction / Running bill"), defaultExpense: "Construction", examples: "site" },
    farmer: { extraExpense: FARM_EXPENSE, saleCategories: both("Farming / Crop sale"), saleWords: ["fasal", "mandi", "gehu", "dhan", "फसल", "मंडी", "गेहूं", "धान"], defaultExpense: "Farming", examples: "farm" },
    rental: { defaultExpense: "Home", extraExpense: [[COMMON_EXPENSE[0][0], "Utilities / Electricity"], [COMMON_EXPENSE[1][0], "Home / Repairs"]], saleCategories: both("Rental income"), saleWords: ["kiraya", "rent", "किराया"], examples: "rent" },
    gym: { extraExpense: [...COMMON_EXPENSE], saleCategories: both("Business / Sales"), saleWords: ["fees", "fee", "फीस"], examples: "fees" },
    coaching: { extraExpense: [...COMMON_EXPENSE], saleCategories: both("Business / Sales"), saleWords: ["fees", "fee", "फीस"], examples: "fees" },
    dhaba: { extraExpense: KITCHEN_EXPENSE, examples: "kitchen" },
    hotel: { extraExpense: KITCHEN_EXPENSE, saleCategories: both("Business / Sales"), saleWords: ["kamra", "room", "booking", "कमरा", "रूम", "बुकिंग"], examples: "kitchen" },
    events: { extraExpense: [[LABOUR, "Shop expenses / Staff salary"], ...KITCHEN_EXPENSE], saleCategories: both("Business / Sales"), saleWords: ["booking", "बुकिंग"], examples: "kitchen" },
    aadhat: { extraExpense: [[LABOUR, "Shop expenses / Staff salary"], ...COMMON_EXPENSE], saleCategories: both("Business / Commission"), saleWords: ["commission", "aadhat", "कमीशन", "आढत"], examples: "agent" },
    freelance: { saleCategories: both("Freelance / Project"), saleWords: ["project", "client"], defaultExpense: "Work" },
    /* A repair shop earns by "marammat": only the electricity is surely an expense. */
    service: { extraExpense: [COMMON_EXPENSE[0]], saleCategories: both("Business / Sales") },
    maker: { extraExpense: [[LABOUR, "Shop expenses / Staff salary"], ...COMMON_EXPENSE], saleCategories: both("Business / Sales") },
};

export const TRANSPORT_EXPENSE: ReadonlyArray<[readonly string[], string]> = [
    [["diesel", "petrol", "fuel", "डीजल", "पेट्रोल"], "Vehicle / Diesel & fuel"],
    [["toll", "टोल"], "Vehicle / Toll"],
    [["tyre", "tyres", "tayar", "टायर"], "Vehicle / Tyres"],
    [["driver", "ड्राइवर"], "Vehicle / Driver pay"],
    [["bhatta", "भत्ता"], "Vehicle / Driver daily allowance"],
    [["loading", "unloading", "hamali", "लोडिंग"], "Vehicle / Loading & unloading"],
    [["kanta", "dharamkanta", "dharmkanta", "dharmkata", "weighbridge", "काँटा", "कांटा", "धर्मकाँटा", "धर्मकांटा"], "Vehicle / Weighbridge - dharam kanta"],
    [["challan", "permit", "चालान"], "Vehicle / Permit & challan"],
];

/** Where a counter sale goes for each kind of business that is not a shop. */
export function speakOptionsFor(packId: string): SpeakPackOptions {
    /* S102: a cart buys at the mandi every morning: "mandi se 2000 ka maal" is that, with nobody to name. */
    if (packId === "thela") { return { extraExpense: [[["mandi", "मंडी", "मण्डी", ...GOODS], "Shop expenses / Stock purchase"]], examples: "cart" }; }
    if (packId === "transport") { return { extraExpense: TRANSPORT_EXPENSE, saleCategories: { cash: "Trips / Freight", upi: "Trips / Freight" }, saleWords: FARE_WORDS, defaultExpense: "Vehicle", examples: "transport" }; }
    /* S87: an auto, taxi or delivery driver's money in is fares; the same vehicle words as a transporter for money out. */
    if (packId === "driver") { return { extraExpense: TRANSPORT_EXPENSE, saleCategories: { cash: "Trips / Passenger fares", upi: "Trips / Passenger fares" }, saleWords: FARE_WORDS, defaultExpense: "Vehicle", examples: "transport" }; }
    return PACK_WORDS[packId] ?? {};
}

export function parseSentence(sentence: string, customers: readonly Party[], suppliers: readonly Party[], options: SpeakPackOptions = {}): SpeakAction | SpeakQuestion {
    const words = sentence.split(/\s+/).filter(Boolean);
    const amount = amountIn(words);
    const way: PayWay = has(words, UPI) ? "upi" : "cash";
    const customer = findParty(words, customers);
    const supplier = findParty(words, suppliers);
    const after = (at: number | undefined, list: readonly string[]) => at !== undefined && words.slice(at + 1).some((w) => list.includes(w));
    const base = { way, note: sentence, text: sentence };
    if (!amount) { return { problem: "amount", text: sentence }; }
    const amountPaise = amount.paise;

    // A supplier said by name: goods on credit, or a payment to them.
    if (supplier && (!customer || supplier.at <= customer.at)) {
        if (has(words, GOODS) && (has(words, UDHAAR) || !has(words, PAID_TO))) {
            return { ...base, kind: "supplierCredit", amountPaise, party: supplier.party };
        }
        if (has(words, PAID_TO) || has(words, ["ko", "को"])) { return { ...base, kind: "supplierPaid", amountPaise, party: supplier.party }; }
    }
    if (customer) {
        const by = words[customer.end + 1];
        // "Ramesh ne 300 diye" / "Ramesh se 300 mile": the customer paid.
        if ((by === "ne" || by === "ने" || by === "se" || by === "से") && after(customer.end, PAID_US)) {
            return { ...base, kind: "udhaarBack", amountPaise, party: customer.party };
        }
        if (has(words, UDHAAR) || by === "ko" || by === "को") { return { ...base, kind: "udhaarGiven", amountPaise, party: customer.party }; }
    }
    // A transport owner says "diesel 2000" without "kharcha": the word itself is the expense.
    const packKind = (options.extraExpense ?? []).find(([keys]) => has(words, keys));
    // Goods on udhaar, or given to someone, is not a cash purchase: that sentence goes on to ask who (S102).
    const goodsToSomeone = packKind?.[1] === "Shop expenses / Stock purchase" && has(words, [...UDHAAR, "ko", "को", "ne", "ने"]);
    if (packKind && !goodsToSomeone && !has(words, SALE)) { return { ...base, kind: "expense", amountPaise, expenseCategory: packKind[1] }; }
    if (has(words, EXPENSE)) {
        const kind = [...(options.extraExpense ?? []), ...EXPENSE_KIND].find(([keys]) => has(words, keys));
        return { ...base, kind: "expense", amountPaise, expenseCategory: kind ? kind[1] : options.defaultExpense ?? "Shop expenses" };
    }
    /* S107: "fees 500", "aaj ka bhada 3000". Said with "diya" it is money given, and is asked about below. */
    if (options.saleWords && has(words, options.saleWords) && !has(words, PAID_TO) && !has(words, ["ko", "को"]) && !has(words, UDHAAR)) { return { ...base, kind: "sale", amountPaise }; }
    if (has(words, SALE) || has(words, ["cash", "nakad", "naqad", "नकद", ...UPI])) {
        return { ...base, kind: "sale", amountPaise };
    }
    // Udhaar or a payment, but the name matched nobody: ask who.
    if (has(words, UDHAAR) || has(words, PAID_TO) || has(words, ["ko", "को", "ne", "ने"])) { return { problem: "who", text: sentence, amountPaise }; }
    return { problem: "what", text: sentence, amountPaise };
}

export function parseSpeech(text: string, customers: readonly Party[], suppliers: readonly Party[], options: SpeakPackOptions = {}): Array<SpeakAction | SpeakQuestion> {
    return sentences(text).map((s) => parseSentence(s, customers, suppliers, options));
}

export const isAction = (x: SpeakAction | SpeakQuestion): x is SpeakAction => "kind" in x;

export interface SpeakAccount { id: string; type: string; isActive: boolean }

/** The kernel event for a confirmed action. Null when no account of the right kind exists. */
export function eventFor(action: SpeakAction, accounts: readonly SpeakAccount[], categoryIds: Readonly<Record<string, string>>, options: SpeakPackOptions = {}): {
    type: "income" | "expense" | "lend" | "lend_repayment" | "borrow" | "borrow_repayment";
    amount: number; accountId?: string; categoryId?: string; borrowLendId?: string; tags?: string[]; note?: string;
} | null {
    const active = accounts.filter((a) => a.isActive);
    const account = action.way === "cash"
        ? active.find((a) => a.type === "cash")
        : active.find((a) => a.type === "upi_wallet") ?? active.find((a) => a.type === "bank");
    const shop = withBook(undefined, "shop");
    const note = action.note;
    switch (action.kind) {
        case "sale":
            if (!account) { return null; }
            return { type: "income", amount: action.amountPaise, accountId: account.id, tags: shop, note,
                categoryId: (options.saleCategories ? categoryIds[options.saleCategories[action.way]] : undefined)
                    ?? categoryIds[action.way === "cash" ? "Shop / Counter sales" : "Shop / UPI sales"] ?? categoryIds.Shop };
        case "udhaarGiven":
            return { type: "lend", amount: action.amountPaise, borrowLendId: action.party!.id, tags: withCustomer(shop, action.party!.id), note };
        case "udhaarBack":
            if (!account) { return null; }
            return { type: "lend_repayment", amount: action.amountPaise, accountId: account.id, borrowLendId: action.party!.id, tags: withCustomer(shop, action.party!.id), note };
        case "supplierPaid":
            if (!account) { return null; }
            return { type: "borrow_repayment", amount: action.amountPaise, accountId: account.id, borrowLendId: action.party!.id, tags: shop, note };
        case "supplierCredit":
            // S105: these two had no book, so a supplier's khata written by speaking counted as Personal.
            return { type: "borrow", amount: action.amountPaise, borrowLendId: action.party!.id, tags: shop, note };
        case "expense":
            if (!account) { return null; }
            return { type: "expense", amount: action.amountPaise, accountId: account.id, tags: shop, note,
                categoryId: categoryIds[action.expenseCategory ?? options.defaultExpense ?? "Shop expenses"] ?? categoryIds[(action.expenseCategory ?? "").split(" / ")[0]] ?? categoryIds["Shop expenses"] };
        default:
            return null;
    }
}
