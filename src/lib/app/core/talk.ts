/* eslint-disable @typescript-eslint/ban-ts-comment -- a word-for-word copy of the app's file; see the note below */
// @ts-nocheck - copied word for word from the app, whose compiler does not ask for a check on every list read; the app's own tests and this site's cover it.
/**
 * S149: an entry made as a conversation, from the app's features/baat/talk.ts: which
 * questions there are, in which order, and what an answer to each one means. Change
 * both together. Pure.
 */
import { dayIn } from "./dayIn.ts";
import { understandFleet, UNIT_WORDS, type FleetStaff, type FleetVehicle, type FreightMode } from "./fleetSpeak.ts";
import { amountIn, normaliseSpeech, partyMatches, soundKey, UDHAAR, UPI, type Party, type PayWay } from "./speak.ts";

export type Flow = "trip" | "khata" | "money" | "staff" | "milk" | "close" | "attend" | "milkbill" | "newmember" | "work" | "workpay";
export type StepId = "day" | "vehicle" | "from" | "to" | "customer" | "load" | "freight" | "mode" | "driver" | "who" | "what" | "amount" | "way" | "side" | "category" | "truck"
    | "worker" | "pay" | "member" | "litres" | "fat" | "shift"
    /* S135 */ | "kind" | "which" | "mark" | "mname" | "deals" | "morning" | "evening" | "rate"
    /* S151: a freelancer's job, and money that came for one */ | "client" | "title" | "due" | "job";
export type AttendMark = "P" | "A" | "H";
export type Deals = "sell" | "buy";
/** A trip still running, as the conversation needs it. */
export interface OpenTrip { id: string; number: string; vehicleId: string; from: string; to: string; date: string }
/** S151: a freelancer's job still waiting for money. */
export interface OpenJob { id: string; title: string; client: string; leftPaise: number }
export type StaffPayKind = "advance" | "salary" | "bhatta" | "returned";
export type MilkShift = "morning" | "evening";
/** S134: somebody on the milk round, as the conversation needs them. Quantities in ml (grams when weighed). */
export interface MilkMember {
    id: string; name: string; byFat: boolean; kg: boolean; usualMorning: number; usualEvening: number; usualFatX10: number;
    /** S135: somebody who gives or takes two milks: which is the first, and the second one's own usual. */
    two?: { first: "cow" | "buffalo"; usualMorning: number; usualEvening: number; usualFatX10: number };
}
export type Side = "in" | "out";
/** `fresh`: a name of the owner's own, added when the entry is written. */
export interface SaidCategory { name: string; fresh?: boolean }
/** "borrowed" and "repaid" are a person's own book only: money taken from somebody, and given back to them. */
export type KhataWhat = "lent" | "back" | "borrowed" | "repaid";
export interface Load { quantity: string; unit: string; material: string }

/** What has been said so far. A key that is there was answered; null, 0 and "" are answers too ("nobody", "not known"). */
export interface Answers {
    day?: string; vehicleId?: string; from?: string; to?: string; customer?: Party | null; load?: Load | null;
    freightPaise?: number; mode?: FreightMode; driverId?: string;
    who?: Party; what?: KhataWhat; amountPaise?: number; way?: PayWay;
    /** S132: money in or out; the time said with the day ("HH:MM"); what it was for; the vehicle a cost is of ("" for none). */
    side?: Side; time?: string; category?: SaidCategory; truckId?: string;
    /** S134: a worker's money; a shift's milk. */
    worker?: Party; pay?: StaffPayKind; member?: Party; ml?: number; fatX10?: number; shift?: MilkShift;
    /** S135: which of two milks (true = the second); the trip to finish; attendance; a new person on the milk round. */
    second?: boolean; tripId?: string; mark?: AttendMark; mname?: string; deals?: Deals; morningMl?: number; eveningMl?: number; ratePaise?: number;
    /** S151: whose job it is (no id: a name not on the list yet; no name: not said), what it was, the day it is to be paid by ("" for none), and the job money came for. */
    client?: Party; title?: string; due?: string; jobId?: string;
}
export interface TalkCtx {
    today: string; vehicles: readonly FleetVehicle[]; staff: readonly FleetStaff[]; customers: readonly Party[];
    /** The time now, "HH:MM": "abhi" is today at this time, and a time ahead of it is not taken. */
    now?: string;
    /** A person's own book (not a business). */
    personal?: boolean;
    /** S132: the categories that can be said, per side, each with every name it goes by (its three languages). */
    categories?: Readonly<Record<Side, ReadonlyArray<{ name: string; said: readonly string[] }>>>;
    /** A category from an everyday word ("chai", "diesel", "bijli"), by the words "Bol ke likho" knows. */
    guess?: (side: Side, text: string) => string | undefined;
    /** S134: the milk round (a dairy only). */
    members?: readonly MilkMember[];
    /** S135: the trips still running (a truck owner only). */
    openTrips?: readonly OpenTrip[];
    /** S151: the jobs waiting for money (a freelancer only, and then a list even when empty). */
    jobs?: readonly OpenJob[];
}
/** What decides which questions are asked. `fixedWho`: opened from a customer's page. `side`: opened as money in or out. `askTruck`: a truck owner's cost is asked which vehicle it is of. */
export interface TalkPlan { fixedWho?: boolean; side?: Side; askTruck?: boolean; /** A person's own book: money can also be taken from somebody and given back. */ personal?: boolean; /** The milk member chosen is paid by fat. */ byFat?: boolean; /** The milk member chosen gives two milks. */ twoMilks?: boolean }

/** The questions of a conversation, in order, for what is known so far. */
export function stepsOf(flow: Flow, a: Answers, plan: TalkPlan = {}): StepId[] {
    if (flow === "khata") { return [...(plan.fixedWho ? [] : ["who" as const]), "what", "amount", ...(a.what === "back" || a.what === "borrowed" || a.what === "repaid" || (plan.personal && a.what === "lent") ? ["way" as const] : []), "day"]; }
    if (flow === "staff") { return ["worker", "pay", "amount", ...(a.pay && a.pay !== "returned" ? ["way" as const] : []), "day"]; }
    if (flow === "milk") { return ["member", ...(plan.twoMilks ? ["kind" as const] : []), "litres", ...(plan.byFat ? ["fat" as const] : []), "shift", "day"]; }
    if (flow === "close") { return ["which", "day"]; }
    if (flow === "work") { return ["client", "title", "amount", "due"]; }
    if (flow === "workpay") { return ["job", "amount", "way", "day"]; }
    if (flow === "attend") { return ["worker", "mark", "day"]; }
    if (flow === "milkbill") { return ["member"]; }
    if (flow === "newmember") { return ["mname", "deals", "morning", "evening", "rate"]; }
    if (flow === "money") {
        const side = plan.side ?? a.side;
        return [...(plan.side ? [] : ["side" as const]), "amount", "day", "category", ...(plan.askTruck && side === "out" ? ["truck" as const] : []), "way"];
    }
    return ["day", "vehicle", "from", "to", "customer", "load", "freight", ...((a.freightPaise ?? 0) > 0 ? ["mode" as const] : []), "driver"];
}
const KEY: Readonly<Record<StepId, keyof Answers>> = {
    day: "day", vehicle: "vehicleId", from: "from", to: "to", customer: "customer", load: "load", freight: "freightPaise", mode: "mode", driver: "driverId",
    who: "who", what: "what", amount: "amountPaise", way: "way", side: "side", category: "category", truck: "truckId",
    worker: "worker", pay: "pay", member: "member", litres: "ml", fat: "fatX10", shift: "shift",
    kind: "second", which: "tripId", mark: "mark", mname: "mname", deals: "deals", morning: "morningMl", evening: "eveningMl", rate: "ratePaise",
    client: "client", title: "title", due: "due", job: "jobId",
};
export const isAnswered = (step: StepId, a: Answers): boolean => a[KEY[step]] !== undefined;
/** The first question still open, or null when everything was said. */
export function nextStep(flow: Flow, a: Answers, plan: TalkPlan = {}): StepId | null {
    return stepsOf(flow, a, plan).find((s) => !isAnswered(s, a)) ?? null;
}
/** The answers without one, so it is asked again. An answer that hung on it goes too: no freight, no "how was it paid". */
export function without(step: StepId, a: Answers): Answers {
    const next = { ...a };
    delete next[KEY[step]];
    if (step === "freight" || step === "customer") { delete next.mode; }
    if (step === "vehicle") { delete next.driverId; }
    if (step === "what") { delete next.way; }
    if (step === "day") { delete next.time; }
    if (step === "pay") { delete next.way; }
    /* Another job has another amount left. */
    if (step === "job") { delete next.amountPaise; }
    /* Another person's milk has its own usual quantity and its own fat. */
    if (step === "member") { delete next.ml; delete next.fatX10; delete next.second; }
    if (step === "kind") { delete next.ml; delete next.fatX10; }
    /* Money in and money out have different names for what it was for. */
    if (step === "side") { delete next.category; delete next.truckId; }
    return next;
}

/* ---------------- the words ---------------- */

const YES = ["haan", "han", "ha", "haa", "hanji", "ji", "yes", "sahi", "theek", "thik", "ok", "okay", "bilkul", "correct", "right", "wahi", "vahi", "हाँ", "हां", "हा", "जी", "सही", "ठीक", "बिल्कुल", "वही"];
const NO = ["nahi", "nahin", "nhi", "na", "no", "galat", "wrong", "nope", "नहीं", "नही", "ना", "गलत"];
const NONE = [...NO, "koi", "kuch", "kuchh", "skip", "chhodo", "chodo", "pata", "khali", "none", "nobody", "nothing", "कोई", "कुछ", "छोड़ो", "छोडो", "पता", "खाली"];
const LATER = ["baad", "bad", "later", "abhi", "pending", "बाद", "अभी"];
const GOT = ["mila", "mile", "mil", "gaya", "aaya", "aaye", "aa", "liya", "cash", "nakad", "naqad", "jama", "received", "paid", "wapas", "vapas", "payment", "paisa", "paise", "diya", "diye",
    "मिला", "मिले", "मिल", "आया", "लिया", "नकद", "जमा", "वापस", "पेमेंट", "पैसा", "पैसे", "दिया", "दिए"];
const GIVEN = ["diya", "diye", "di", "दिया", "दिए", "दी"];
const GIVER = ["maine", "mene", "humne", "hamne", "hai", "tha", "मैंने", "हमने", "है", "था"];
const GOODS = ["maal", "saman", "samaan", "lent", "gave", "माल", "सामान"];
const IN_WORDS = ["aaya", "aaye", "aayi", "mila", "mile", "mili", "kamai", "kamaya", "income", "received", "bikri", "becha", "jama", "salary", "in", "आया", "आए", "आई", "मिला", "मिले", "कमाई", "बिक्री", "जमा"];
const OUT_WORDS = ["gaya", "gaye", "gayi", "kharch", "kharcha", "kharche", "kharida", "diya", "diye", "bhara", "expense", "spent", "paid", "out", "गया", "गए", "गई", "खर्च", "खर्चा", "ख़र्च", "खरीदा", "दिया", "दिए", "भरा"];
const TOOK = ["liya", "liye", "li", "lena", "karz", "karza", "loan", "took", "borrowed", "लिया", "लिए", "ली", "कर्ज", "कर्ज़"];
const GAVE_BACK = ["chukaya", "chukaye", "chuka", "lautaya", "lautaye", "lauta", "repaid", "चुकाया", "चुकाए", "लौटाया", "लौटाए"];
const PAY_WORDS: Readonly<Record<Exclude<StaffPayKind, "returned">, readonly string[]>> = {
    advance: ["advance", "adwans", "advans", "adv", "peshgi", "एडवांस", "एडवान्स", "पेशगी"],
    salary: ["salary", "tankha", "tankhwah", "tankhah", "pagar", "pagaar", "vetan", "mahina", "सैलरी", "तनख्वाह", "तनखा", "पगार", "वेतन"],
    bhatta: ["bhatta", "khuraki", "khoraki", "khurak", "khuraak", "kharchi", "भत्ता", "खुराकी", "खुराक", "खर्ची"],
};
const RETURNED = ["wapas", "vapas", "lautaya", "lautaye", "lauta", "returned", "वापस", "लौटाया", "लौटाए"];
const MORNING = ["subah", "savere", "morning", "सुबह", "सवेरे"];
const EVENING = ["shaam", "sham", "evening", "raat", "शाम", "रात"];
const MILK_WORDS = ["doodh", "dudh", "dudh", "milk", "litre", "liter", "ltr", "दूध", "लीटर"];
const USUAL = ["roz", "rozana", "usual", "utna", "utni", "jitna", "hamesha", "रोज़", "रोज", "उतना", "हमेशा"];
const PART: Readonly<Record<string, number>> = { adha: 500, aadha: 500, half: 500, "आधा": 500, paav: 250, pav: 250, pao: 250, quarter: 250, "पाव": 250, sawa: 1250, "सवा": 1250, dedh: 1500, "डेढ़": 1500, "डेढ": 1500, dhai: 2500, "ढाई": 2500, pauna: 750, paune: 750, "पौना": 750, "पौन": 750 };
const COW = ["gaay", "gai", "gay", "cow", "गाय"];
const BUFFALO = ["bhains", "bhais", "bhens", "buffalo", "भैंस"];
const PRESENT = ["aaya", "aaye", "aayi", "hazir", "haazir", "present", "kaam", "आया", "आए", "आई", "हाज़िर", "हाजिर"];
const ABSENT = ["chutti", "chhutti", "absent", "gair", "gayab", "nagha", "naga", "छुट्टी", "ग़ैर", "गैर", "नागा"];
const HALF = ["adha", "aadha", "half", "आधा"];
const SELLS = ["bechta", "bechte", "bechti", "becha", "deta", "dete", "grahak", "customer", "ghar", "sell", "बेचता", "बेचते", "देता", "देते", "ग्राहक", "घर"];
const BUYS = ["kharidta", "kharidte", "kharida", "leta", "lete", "kisan", "farmer", "buy", "खरीदता", "खरीदते", "लेता", "लेते", "किसान"];
const DONE_WORDS = ["poori", "puri", "pura", "poora", "khatam", "band", "finish", "finished", "complete", "pahunch", "pahunchi", "khali", "पूरी", "पूरा", "खत्म", "ख़त्म", "बंद", "पहुँच", "पहुंच"];
const ATTEND_WORDS = ["hazri", "haziri", "haazri", "attendance", "हाज़िरी", "हाजिरी", ...ABSENT];
const NEW_WORDS = ["naya", "nayi", "naye", "new", "add", "jodo", "jod", "banao", "नया", "नई", "नए", "जोड़ो", "जोडो", "बनाओ"];
const NOW = ["abhi", "now", "abhi-abhi", "अभी"];
const CASH = ["cash", "nakad", "naqad", "kesh", "नकद", "कैश"];
/** Said around an answer without being part of it. */
const FILLER = new Set(["se", "tak", "ko", "ka", "ki", "ke", "hai", "tha", "thi", "ja", "jana", "jaana", "raha", "rahi", "gaadi", "gadi", "truck", "from", "to", "the", "is", "it", "was", "going", "wala", "wali", "number",
    "naam", "name", "customer", "driver", "party", "maal", "bhada", "bhaada", "freight", "rupaye", "rupay", "rupees", "rs", "mein", "me", "par", "pe", "aur",
    "से", "तक", "को", "का", "की", "के", "है", "था", "थी", "जा", "जाना", "रहा", "रही", "गाड़ी", "गाडी", "ट्रक", "वाला", "वाली", "नंबर", "नाम", "ग्राहक", "ड्राइवर", "पार्टी", "भाड़ा", "भाडा", "रुपये", "रुपए", "में", "पर", "और"]);

const GRAMMAR = new Set(["se", "ko", "ka", "ki", "ke", "hai", "tha", "thi", "mein", "me", "par", "pe", "aur", "ye", "yeh", "wala", "wali", "ek", "category", "karo", "kar", "do", "liye", "the", "is", "it", "was", "for", "on", "a",
    "से", "को", "का", "की", "के", "है", "था", "थी", "में", "पर", "और", "ये", "यह", "वाला", "वाली", "एक", "कैटेगरी", "करो", "लिए"]);
export const wordsOf = (text: string): string[] => normaliseSpeech(text).replace(/[?!।.,;:"'()]+(?=\s|$)/g, " ").split(/\s+/).filter(Boolean);
const any = (words: readonly string[], list: readonly string[]) => words.some((w) => list.includes(w));
const title = (w: string) => (/^[a-z]/.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : w);
const plate = (w: string) => w.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** "Is that right?" answered: yes, no, or something else (which is then taken as the answer said again). */
export function yesNo(text: string): "yes" | "no" | null {
    const words = wordsOf(text);
    if (words.length === 0 || words.length > 4) { return null; }
    if (any(words, NO)) { return "no"; }
    /* "Sanjay ji" said again is a name, not a yes: every word has to be a yes word. */
    return words.every((w) => YES.includes(w) || w === "hai" || w === "h" || w === "है") ? "yes" : null;
}
const isNone = (words: readonly string[]) => words.length <= 4 && any(words, NONE);

/* S151: words of a freelancer's work. */
const WORK_WORDS = ["kaam", "kam", "project", "job", "gig", "work", "client", "काम", "प्रोजेक्ट", "क्लाइंट"];
/** Which job is meant, by its client's name and what it was. */
function readJob(words: readonly string[], jobs: readonly OpenJob[]): Read {
    if (jobs.length === 0) { return { ok: false, why: "unknown" }; }
    const keys = new Set(words.filter((w) => !GRAMMAR.has(w) && !WORK_WORDS.includes(w) && !/^\d/.test(w)).map(soundKey).filter((k) => k.length >= 2));
    const scored = jobs.map((j) => ({ j, hit: new Set(wordsOf(`${j.client} ${j.title}`).map(soundKey).filter((k) => keys.has(k))).size }));
    const top = Math.max(0, ...scored.map((x) => x.hit));
    const best = top > 0 ? scored.filter((x) => x.hit === top).map((x) => x.j) : [];
    if (best.length === 1) { return { ok: true, patch: { jobId: best[0].id } }; }
    return best.length > 1 ? { ok: false, why: "many", ids: best.map((j) => j.id) } : { ok: false, why: "unknown", ids: jobs.map((j) => j.id) };
}
/** The day money is promised for: "15 din", "agle hafte", "ek mahine", "10 tareekh", "kal". "" when none was agreed. */
function readDue(words: readonly string[], today: string): string | null {
    const ahead = (days: number) => { const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    const digit = words.find((w) => /^\d{1,3}$/.test(w));
    const counted = digit ? null : amountIn(words);
    const n = digit ? Number(digit) : counted ? Math.round(counted.paise / 100) : 0;
    if (any(words, ["din", "dino", "days", "day", "दिन", "दिनों"])) { return n > 0 && n <= 365 ? ahead(n) : null; }
    if (any(words, ["hafta", "hafte", "hafton", "week", "weeks", "हफ्ता", "हफ्ते", "हफ़्ते"])) { return ahead(7 * Math.min(52, n || 1)); }
    if (any(words, ["mahina", "mahine", "month", "months", "महीना", "महीने"])) { return ahead(30 * Math.min(12, n || 1)); }
    if (any(words, ["aaj", "today", "आज"])) { return today; }
    if (any(words, ["kal", "tomorrow", "कल"])) { return ahead(1); }
    if (any(words, ["parso", "parson", "परसों"])) { return ahead(2); }
    if (n >= 1 && n <= 31) {
        /* A bare date is the next one of that number. */
        for (let i = 0; i < 62; i += 1) { const day = ahead(i); if (Number(day.slice(8)) === n) { return day; } }
    }
    return isNone(words) || any(words, LATER) ? "" : null;
}

/* ---------------- reading one answer ---------------- */

export type Miss = "empty" | "unknown" | "many" | "needsCustomer";
export type Read =
    | { ok: true; patch: Partial<Answers> }
    /** `choices`: the ones it could be (ids for a vehicle or a driver, people for a name). `name`: a name nobody on the books has, as said. */
    | { ok: false; why: Miss; ids?: string[]; people?: Party[]; name?: string; /** S132: the categories it could be. */ names?: string[] };

/** The hour said: "5 baje", "shaam 5 baje", "5:30", "17:00", "subah 9". Null when no time was said. */
function readTime(words: readonly string[]): { time: string; rest: string[] } | null {
    const PART: Readonly<Record<string, "am" | "pm" | "noon" | "night">> = {
        subah: "am", savere: "am", morning: "am", am: "am", "सुबह": "am", "सवेरे": "am", dopahar: "noon", dopeher: "noon", afternoon: "noon", "दोपहर": "noon",
        shaam: "pm", sham: "pm", evening: "pm", pm: "pm", "शाम": "pm", raat: "night", night: "night", "रात": "night",
    };
    const BAJE = ["baje", "baj", "bajkar", "oclock", "o'clock", "बजे", "बज"];
    const partAt = words.findIndex((w) => PART[w] !== undefined);
    const at = words.findIndex((w, i) => /^\d{1,2}[:.]\d{2}$/.test(w) || (/^\d{1,2}$/.test(w) && (BAJE.includes(words[i + 1]) || (partAt >= 0 && Math.abs(partAt - i) === 1))));
    if (at < 0) { return null; }
    const m = /^(\d{1,2})(?:[:.](\d{2}))?$/.exec(words[at]);
    if (!m) { return null; }
    let hour = Number(m[1]); const minute = Number(m[2] ?? 0);
    if (hour > 23 || minute > 59) { return null; }
    const part = partAt >= 0 ? PART[words[partAt]] : undefined;
    if (part === "pm" && hour < 12) { hour += 12; }
    if (part === "noon" && hour < 6) { hour += 12; }
    if (part === "night" && hour >= 6 && hour < 12) { hour += 12; }
    if (part === "am" && hour === 12) { hour = 0; }
    const used = new Set<number>([at, ...(BAJE.includes(words[at + 1]) ? [at + 1] : []), ...(partAt >= 0 ? [partAt] : [])]);
    return { time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`, rest: words.filter((_, i) => !used.has(i)) };
}

/** The day said, and the time when one was said with it. "Abhi" is today, now. */
function readDay(all: readonly string[], today: string, now?: string): { day: string; time?: string } | null {
    const timed = readTime(all);
    const isNow = all.some((w) => NOW.includes(w));
    const words = (timed ? timed.rest : all).filter((w) => !NOW.includes(w));
    const day = words.length === 0 ? (isNow || timed ? today : null) : dayOf(words, today);
    if (!day) { return null; }
    /* A time still to come today was not when it happened: it is taken as now. */
    const time = timed && !(day === today && now && timed.time > now) ? timed.time : isNow && day === today ? now : undefined;
    return { day, ...(time ? { time } : {}) };
}
function dayOf(words: readonly string[], today: string): string | null {
    const text = words.join(" ");
    const found = dayIn(text, today).day;
    if (found) { return found; }
    /* "28", "28/12", "28-12-2026": a date said bare. */
    const m = /^(\d{1,2})(?:[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?)?$/.exec(words.filter((w) => !FILLER.has(w)).join(""));
    if (!m) { return null; }
    if (!m[2]) { return dayIn(`${Number(m[1])} tareekh`, today).day; }
    const [ty] = today.split("-").map(Number);
    const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : ty;
    const pick = (year: number) => { const d = new Date(year, Number(m[2]) - 1, Number(m[1])); const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; return d.getDate() === Number(m[1]) && iso <= today ? iso : null; };
    return pick(y) ?? (m[3] ? null : pick(y - 1));
}

/** What it was for: a name on the list (in any of its languages), an everyday word for one, or a new name of the owner's own. */
function readCategory(words: readonly string[], text: string, side: Side, ctx: TalkCtx): Read {
    const list = ctx.categories?.[side] ?? [];
    const fresh = words.findIndex((w) => NEW_WORDS.includes(w));
    /* "Bhada", "maal" and "driver" are noise in a trip's answers and names here. */
    const said = words.filter((w) => !GRAMMAR.has(w) && !NEW_WORDS.includes(w) && !/^\d+$/.test(w));
    if (said.length === 0) { return { ok: false, why: "empty" }; }
    const keys = new Set(said.map(soundKey).filter((k) => k.length >= 2));
    const scored = list.map((c) => {
        const best = Math.max(0, ...c.said.map((label) => {
            const parts = wordsOf(label).map(soundKey).filter((k) => k.length >= 2);
            const hit = parts.filter((k) => keys.has(k)).length;
            /* The half point: the whole label was said, and nothing else that could be a name. */
            return parts.length === 0 || hit === 0 ? 0 : hit + (hit === parts.length && hit === keys.size ? 0.5 : 0);
        }));
        return { c, best };
    }).filter((x) => x.best > 0);
    const top = Math.max(0, ...scored.map((x) => x.best));
    const best = scored.filter((x) => x.best === top);
    if (fresh < 0) {
        if (best.length === 1) { return { ok: true, patch: { category: { name: best[0].c.name } } }; }
        const guessed = ctx.guess?.(side, text);
        if (guessed && list.some((c) => c.name === guessed)) { return { ok: true, patch: { category: { name: guessed } } }; }
        if (best.length > 1) { return { ok: false, why: "many", names: best.slice(0, 6).map((x) => x.c.name) }; }
        return { ok: false, why: "unknown", name: said.slice(0, 3).map(title).join(" ") };
    }
    /* "Naya hai, jodo: ..." A name already on the list is that one, never a second of the same. */
    if (best.length === 1 && best[0].best % 1 !== 0) { return { ok: true, patch: { category: { name: best[0].c.name } } }; }
    const name = said.slice(0, 3).map(title).join(" ");
    return name.length <= 30 ? { ok: true, patch: { category: { name, fresh: true } } } : { ok: false, why: "unknown" };
}

function readVehicle(words: readonly string[], vehicles: readonly FleetVehicle[]): Read {
    if (vehicles.length === 0) { return { ok: false, why: "unknown" }; }
    const said = plate(words.filter((w) => !FILLER.has(w)).join(""));
    if (said === "") { return { ok: false, why: "empty" }; }
    const whole = vehicles.filter((v) => v.id === said);
    const digits = said.replace(/\D/g, "");
    const fits = whole.length > 0 ? whole : vehicles.filter((v) => (digits.length >= 2 && v.id.endsWith(digits)) || (said.length >= 4 && v.id.endsWith(said)));
    if (fits.length === 1) { return { ok: true, patch: { vehicleId: fits[0].id } }; }
    return { ok: false, why: fits.length > 1 ? "many" : "unknown", ids: (fits.length > 1 ? fits : vehicles).map((v) => v.id) };
}

/** A place: the words said, without "se", "tak" and the like. "Gaya se Darbhanga" to the first question answers both. */
function readPlace(step: "from" | "to", words: readonly string[]): Read {
    const cut = words.findIndex((w, i) => i > 0 && (w === "se" || w === "से" || w === "to") && i < words.length - 1);
    const name = (list: readonly string[]) => list.filter((w) => !FILLER.has(w) && !/^\d+$/.test(w)).slice(0, 3).map(title).join(" ");
    if (step === "from" && cut > 0) {
        const from = name(words.slice(0, cut)); const to = name(words.slice(cut + 1));
        if (from && to) { return { ok: true, patch: { from, to } }; }
    }
    const place = name(words);
    return place ? { ok: true, patch: { [step]: place } } : { ok: false, why: "empty" };
}

function readPerson(words: readonly string[], people: readonly Party[]): { one?: Party; many?: Party[]; name: string } {
    const said = words.filter((w) => !FILLER.has(w) && !/^\d+$/.test(w));
    const found = partyMatches(said, people);
    const name = said.slice(0, 3).map(title).join(" ");
    return found.length === 1 ? { one: found[0], name } : found.length > 1 ? { many: found, name } : { name };
}

function readLoad(words: readonly string[]): Load | null {
    const at = words.findIndex((w) => /^\d+(\.\d+)?$/.test(w));
    const unitAt = words.findIndex((w) => UNIT_WORDS[w] !== undefined);
    const material = words.filter((w, i) => i !== at && i !== unitAt && !FILLER.has(w) && !/^\d/.test(w)).slice(0, 3).map(title).join(" ");
    if (at < 0 && !material) { return null; }
    return { quantity: at >= 0 ? words[at] : "", unit: unitAt >= 0 ? UNIT_WORDS[words[unitAt]] : at >= 0 ? "ton" : "", material };
}

/** What the answer to one question means. `a`: what was said before it. */
export function readAnswer(step: StepId, text: string, a: Answers, ctx: TalkCtx): Read {
    const words = wordsOf(text);
    if (words.length === 0) { return { ok: false, why: "empty" }; }
    switch (step) {
        case "day": { const d = readDay(words, ctx.today, ctx.now); return d ? { ok: true, patch: d } : { ok: false, why: "unknown" }; }
        case "side": {
            const out = any(words, OUT_WORDS); const into = any(words, IN_WORDS);
            return out === into ? { ok: false, why: "unknown" } : { ok: true, patch: { side: out ? "out" : "in" } };
        }
        case "category": return a.side ? readCategory(words, text, a.side, ctx) : { ok: false, why: "unknown" };
        case "truck": {
            if (isNone(words)) { return { ok: true, patch: { truckId: "" } }; }
            const r = readVehicle(words, ctx.vehicles);
            return r.ok ? { ok: true, patch: { truckId: r.patch.vehicleId ?? "" } } : r;
        }
        case "vehicle": return readVehicle(words, ctx.vehicles);
        case "from": case "to": return readPlace(step, words);
        case "customer": case "who": {
            if (step === "customer" && isNone(words)) { return { ok: true, patch: { customer: null } }; }
            const p = readPerson(words, ctx.customers);
            if (p.one) { return { ok: true, patch: step === "who" ? { who: p.one } : { customer: p.one } }; }
            return p.many ? { ok: false, why: "many", people: p.many } : { ok: false, why: p.name ? "unknown" : "empty", ...(p.name ? { name: p.name } : {}) };
        }
        case "load": {
            if (isNone(words)) { return { ok: true, patch: { load: null } }; }
            const load = readLoad(words);
            return load ? { ok: true, patch: { load } } : { ok: false, why: "unknown" };
        }
        case "freight": case "amount": {
            const amount = amountIn(words);
            if (amount) { return { ok: true, patch: step === "freight" ? { freightPaise: amount.paise } : { amountPaise: amount.paise } }; }
            return step === "freight" && (isNone(words) || any(words, LATER)) ? { ok: true, patch: { freightPaise: 0 } } : { ok: false, why: "unknown" };
        }
        case "mode": {
            if (any(words, UDHAAR)) { return a.customer ? { ok: true, patch: { mode: "credit" } } : { ok: false, why: "needsCustomer" }; }
            if (any(words, LATER) || any(words, NO)) { return { ok: true, patch: { mode: "later" } }; }
            if (any(words, UPI)) { return { ok: true, patch: { mode: "received", way: "upi" } }; }
            return any(words, GOT) ? { ok: true, patch: { mode: "received", way: "cash" } } : { ok: false, why: "unknown" };
        }
        case "driver": {
            const drivers = ctx.staff.filter((s) => s.role === "driver");
            const usual = drivers.filter((s) => s.vehicleId === a.vehicleId);
            if (yesNo(text) === "yes" && usual.length === 1) { return { ok: true, patch: { driverId: usual[0].id } }; }
            const p = readPerson(words, drivers.length > 0 ? drivers : ctx.staff);
            if (p.one) { return { ok: true, patch: { driverId: p.one.id } }; }
            if (p.many) { return { ok: false, why: "many", ids: p.many.map((x) => x.id) }; }
            return isNone(words) ? { ok: true, patch: { driverId: "" } } : { ok: false, why: "unknown", ids: drivers.map((s) => s.id) };
        }
        case "what": {
            /* A person's own book: "udhaar liya" is money taken; "chukaya" is that money given back. */
            if (ctx.personal && any(words, GAVE_BACK)) { return { ok: true, patch: { what: "repaid" } }; }
            if (ctx.personal && any(words, TOOK) && !any(words, ["wapas", "vapas", "वापस"])) { return { ok: true, patch: { what: "borrowed" } }; }
            if (any(words, UDHAAR) || any(words, GOODS)) { return { ok: true, patch: { what: "lent" } }; }
            /* S149: "diya" to "did you give, or get?" is money given. "Ramesh ne diya" is him paying. */
            if (any(words, GIVEN) && !any(words, RETURNED) && (any(words, ["ko", "को"]) || words.every((w) => GIVEN.includes(w) || GIVER.includes(w)))) { return { ok: true, patch: { what: "lent" } }; }
            return any(words, GOT) || any(words, TOOK) ? { ok: true, patch: { what: "back" } } : { ok: false, why: "unknown" };
        }
        case "worker": {
            const p = readPerson(words, ctx.staff);
            if (p.one) { return { ok: true, patch: { worker: { id: p.one.id, name: p.one.name } } }; }
            return p.many ? { ok: false, why: "many", ids: p.many.map((x) => x.id) } : { ok: false, why: "unknown", ids: ctx.staff.map((x) => x.id) };
        }
        case "pay": {
            const kind = (Object.keys(PAY_WORDS) as Array<Exclude<StaffPayKind, "returned">>).find((k) => any(words, PAY_WORDS[k]));
            /* "Advance wapas diya" is the advance coming back, not another advance. */
            if (any(words, RETURNED)) { return { ok: true, patch: { pay: "returned" } }; }
            return kind ? { ok: true, patch: { pay: kind } } : { ok: false, why: "unknown" };
        }
        case "member": {
            const list = ctx.members ?? [];
            const p = readPerson(words.filter((w) => !MILK_WORDS.includes(w)), list);
            if (p.one) { return { ok: true, patch: { member: { id: p.one.id, name: p.one.name } } }; }
            return p.many ? { ok: false, why: "many", ids: p.many.map((x) => x.id) } : { ok: false, why: "unknown", ids: list.slice(0, 12).map((x) => x.id) };
        }
        case "litres": {
            const ml = readMilk(words, ctx.members?.find((m) => m.id === a.member?.id), a.shift, a.second === true);
            return ml !== null ? { ok: true, patch: { ml } } : { ok: false, why: "unknown" };
        }
        case "fat": {
            const member = ctx.members?.find((m) => m.id === a.member?.id);
            const usualFat = a.second && member?.two ? member.two.usualFatX10 : member?.usualFatX10 ?? 0;
            if (yesNo(text) === "yes" && usualFat > 0) { return { ok: true, patch: { fatX10: usualFat } }; }
            const said = words.find((w) => /^\d{1,2}(\.\d)?$/.test(w));
            const x10 = said ? Math.round(Number(said) * 10) : 0;
            return x10 >= 20 && x10 <= 150 ? { ok: true, patch: { fatX10: x10 } } : { ok: false, why: "unknown" };
        }
        case "shift": {
            if (any(words, MORNING)) { return { ok: true, patch: { shift: "morning" } }; }
            return any(words, EVENING) ? { ok: true, patch: { shift: "evening" } } : { ok: false, why: "unknown" };
        }
        case "kind": {
            const two = ctx.members?.find((m) => m.id === a.member?.id)?.two;
            const said = any(words, COW) ? "cow" : any(words, BUFFALO) ? "buffalo" : null;
            return two && said ? { ok: true, patch: { second: said !== two.first } } : { ok: false, why: "unknown" };
        }
        case "which": {
            const open = ctx.openTrips ?? [];
            if (open.length === 0) { return { ok: false, why: "unknown" }; }
            /* "T-0004", "trip 4", or the vehicle it is on. */
            const digits = words.join("").replace(/\D/g, "");
            const byNumber = open.filter((t) => digits !== "" && Number(t.number.replace(/\D/g, "")) === Number(digits) && (any(words, ["trip", "ट्रिप"]) || /^t-?\d+$/.test(words.join(""))));
            const v = byNumber.length === 0 ? readVehicle(words.filter((w) => w !== "trip" && w !== "ट्रिप"), ctx.vehicles) : null;
            const fits = byNumber.length > 0 ? byNumber : v?.ok ? open.filter((t) => t.vehicleId === v.patch.vehicleId) : [];
            if (fits.length === 1) { return { ok: true, patch: { tripId: fits[0].id } }; }
            return { ok: false, why: fits.length > 1 ? "many" : "unknown", ids: (fits.length > 1 ? fits : open).map((t) => t.id) };
        }
        case "mark": {
            if (any(words, HALF)) { return { ok: true, patch: { mark: "H" } }; }
            /* "Nahi aaya" is absent, though "aaya" alone is present. */
            if (any(words, ABSENT) || any(words, NO)) { return { ok: true, patch: { mark: "A" } }; }
            return any(words, PRESENT) || yesNo(text) === "yes" ? { ok: true, patch: { mark: "P" } } : { ok: false, why: "unknown" };
        }
        case "mname": {
            const name = words.filter((w) => !FILLER.has(w) && !NEW_WORDS.includes(w) && !MILK_WORDS.includes(w) && !SELLS.includes(w) && !BUYS.includes(w) && !/^\d/.test(w) && !["hai", "ka", "member", "naya"].includes(w)).slice(0, 3).map(title).join(" ");
            if (!name) { return { ok: false, why: "empty" }; }
            /* Somebody already on the round is not added a second time. */
            const same = (ctx.members ?? []).filter((m) => m.name.toLowerCase() === name.toLowerCase());
            return same.length > 0 ? { ok: false, why: "many", ids: same.map((m) => m.id) } : { ok: true, patch: { mname: name } };
        }
        case "deals": {
            const sell = any(words, SELLS); const buy = any(words, BUYS);
            return sell === buy ? { ok: false, why: "unknown" } : { ok: true, patch: { deals: sell ? "sell" : "buy" } };
        }
        case "morning": case "evening": {
            if (isNone(words)) { return { ok: true, patch: step === "morning" ? { morningMl: 0 } : { eveningMl: 0 } }; }
            const ml = readMilk(words, undefined, undefined);
            return ml !== null ? { ok: true, patch: step === "morning" ? { morningMl: ml } : { eveningMl: ml } } : { ok: false, why: "unknown" };
        }
        case "rate": { const rate = amountIn(words); return rate && rate.paise <= 100000 ? { ok: true, patch: { ratePaise: rate.paise } } : { ok: false, why: "unknown" }; }
        case "job": return readJob(words, ctx.jobs ?? []);
        case "client": {
            if (isNone(words)) { return { ok: true, patch: { client: { id: "", name: "" } } }; }
            const p = readPerson(words.filter((w) => !WORK_WORDS.includes(w)), ctx.customers);
            if (p.one) { return { ok: true, patch: { client: { id: p.one.id, name: p.one.name } } }; }
            if (p.many) { return { ok: false, why: "many", people: p.many }; }
            /* A client heard for the first time is taken by the name said; it is said back before anything is written. */
            return p.name ? { ok: true, patch: { client: { id: "", name: p.name } } } : { ok: false, why: "empty" };
        }
        case "title": {
            const name = words.filter((w) => !GRAMMAR.has(w)).slice(0, 8).join(" ");
            return name ? { ok: true, patch: { title: name.charAt(0).toUpperCase() + name.slice(1) } } : { ok: false, why: "empty" };
        }
        case "due": { const due = readDue(words, ctx.today); return due === null ? { ok: false, why: "unknown" } : { ok: true, patch: { due } }; }
        case "way": {
            if (any(words, UPI)) { return { ok: true, patch: { way: "upi" } }; }
            return any(words, CASH) ? { ok: true, patch: { way: "cash" } } : { ok: false, why: "unknown" };
        }
        default: return { ok: false, why: "unknown" };
    }
}

/** Does every word typed begin a word of this name? "ram y" is Ram Yadav; "Ram Kumar" is not. */
const isWrittenAs = (typed: string, name: string): boolean => { const parts = name.toLowerCase().split(/\s+/); return typed.toLowerCase().split(" ").every((w) => parts.some((x) => x.startsWith(w))); };

/**
 * S153: the answer is typed now, so a name is taken as it was written. The
 * reader for speech drops words like "naya" and "gaadi" as noise, and takes a
 * name that sounds alike as the same person; for typed words both are wrong.
 * A person who only sounds alike is offered, never taken.
 */
export function readTyped(step: StepId, text: string, a: Answers, ctx: TalkCtx): Read {
    const tidy = text.trim().replace(/\s+/g, " ").slice(0, 60); const named = /\p{L}/u.test(tidy);
    const heard = readAnswer(step, text, a, ctx);
    switch (step) {
        case "title": return tidy ? { ok: true, patch: { title: tidy } } : heard;
        case "mname": {
            const same = (ctx.members ?? []).filter((m) => m.name.toLowerCase() === tidy.toLowerCase());
            return same.length > 0 ? { ok: false, why: "many", ids: same.map((m) => m.id) } : named ? { ok: true, patch: { mname: tidy } } : { ok: false, why: "unknown" };
        }
        case "from": case "to": return heard.ok && heard.patch.from && heard.patch.to ? heard : named ? { ok: true, patch: { [step]: tidy } } : { ok: false, why: "unknown" };
        case "customer": case "who": case "client": {
            if (!named) { return { ok: false, why: "unknown" }; }
            const as = (x: Party): Read => ({ ok: true, patch: step === "who" ? { who: x } : step === "client" ? { client: { id: x.id, name: x.name } } : { customer: x } });
            const exact = ctx.customers.filter((c) => c.name.trim().toLowerCase() === tidy.toLowerCase());
            if (exact.length === 1) { return as(exact[0]); }
            if (heard.ok && (heard.patch.customer === null || (step === "client" && heard.patch.client?.name === ""))) { return heard; }
            const fits = ctx.customers.filter((c) => isWrittenAs(tidy, c.name));
            if (fits.length === 1) { return as(fits[0]); }
            if (fits.length > 1) { return { ok: false, why: "many", people: fits.slice(0, 12) }; }
            if (step === "client") { return { ok: true, patch: { client: { id: "", name: tidy } } }; }
            const alike = heard.ok ? heard.patch.who ?? heard.patch.customer : undefined;
            return { ok: false, why: "unknown", name: tidy, ...(alike ? { people: [alike] } : !heard.ok && heard.people ? { people: heard.people } : {}) };
        }
        case "category": return !heard.ok && heard.why === "unknown" && named ? { ...heard, name: tidy.slice(0, 30) } : heard;
        default: return heard;
    }
}

/**
 * A shift's milk as said: "2 litre", "dedh", "adha litre", "500 ml", "paav", or "roz jitna" for the usual.
 * In ml (grams for milk that is weighed). Null when no quantity was said.
 */
function readMilk(words: readonly string[], member: MilkMember | undefined, shift: MilkShift | undefined, second = false): number | null {
    if (member && (any(words, USUAL) || yesNoWords(words) === "yes")) {
        const of = second && member.two ? member.two : member;
        const usual = shift === "evening" ? of.usualEvening : shift === "morning" ? of.usualMorning : of.usualMorning || of.usualEvening;
        if (usual > 0) { return usual; }
    }
    const small = any(words, ["ml", "gram", "grams", "gm", "एमएल", "ग्राम"]);
    const at = words.findIndex((w) => /^\d+(\.\d{1,3})?$/.test(w));
    const part = words.find((w) => PART[w] !== undefined);
    if (at >= 0) {
        const n = Number(words[at]);
        /* "2 sawa"? No: a number with a part after it is that many and a part more only for "adha" ("2 aur adha" is rare); a part before a number scales nothing. */
        const ml = small || (Number.isInteger(n) && n >= 100) ? Math.round(n) : Math.round(n * 1000) + (part && (part === "adha" || part === "aadha" || part === "आधा" || part === "half") && words.indexOf(part) > at ? 500 : 0);
        return ml > 0 && ml <= 500000 ? ml : null;
    }
    if (part) { return PART[part]; }
    const counted = amountIn(words);
    return counted && counted.paise <= 50000 * 100 ? Math.round(counted.paise * 10) : null;
}
const yesNoWords = (words: readonly string[]): "yes" | null => (words.length > 0 && words.length <= 3 && words.every((w) => YES.includes(w) || w === "hai" || w === "है") ? "yes" : null);

/** The vehicle's own driver, offered in the question so "haan" is enough. */
export function usualDriver(a: Answers, ctx: TalkCtx): FleetStaff | null {
    const usual = ctx.staff.filter((s) => s.role === "driver" && s.vehicleId === a.vehicleId && a.vehicleId);
    return usual.length === 1 ? usual[0] : null;
}

/** Everything said, as the one line "Bol ke likho" would have understood: so it is written by the same hands. */
export function tripLineOf(a: Answers): { kind: "trip"; text: string; note: string; amountPaise: number; way: PayWay; vehicleId: string; trip: null; party?: Party; from: string; to: string; mode: FreightMode; driverId: string; quantity: string; unit: string; material: string; day: string } | null {
    if (!a.day || !a.vehicleId || !a.from || !a.to) { return null; }
    const amountPaise = a.freightPaise ?? 0;
    return {
        kind: "trip", text: `${a.from} - ${a.to}`, note: "", amountPaise, way: a.way ?? "cash", vehicleId: a.vehicleId, trip: null, ...(a.customer ? { party: a.customer } : {}),
        from: a.from, to: a.to, mode: amountPaise > 0 ? a.mode ?? "later" : "later", driverId: a.driverId ?? "",
        quantity: a.load?.quantity ?? "", unit: a.load?.unit || "ton", material: a.load?.material ?? "", day: a.day,
    };
}
export function khataActionOf(a: Answers, who: Party | null): { kind: "udhaarGiven" | "udhaarBack" | "borrowed" | "paidBack"; amountPaise: number; way: PayWay; party: Party; note: string; text: string; day: string } | null {
    const party = who ?? a.who;
    if (!party || !a.what || !a.amountPaise || !a.day) { return null; }
    const kind = a.what === "lent" ? "udhaarGiven" as const : a.what === "back" ? "udhaarBack" as const : a.what === "borrowed" ? "borrowed" as const : "paidBack" as const;
    return { kind, amountPaise: a.amountPaise, way: a.way ?? "cash", party, note: "", text: "", day: a.day };
}

/** The word said for a category, as a sentence "Bol ke likho" can read: it then names the category that word falls under. */
export const probeOf = (side: Side, said: string): string => (side === "out" ? `${said} 100 kharcha` : `${said} 100 mila`);

/* ---------------- S133: more than one answer in a breath ---------------- */

/**
 * What else was said along with the answer to `step`. "500 kharcha diesel
 * cash" to "how much?" has also said what it was for and how it was paid;
 * those are then not asked. Only what is said plainly is taken: a number
 * is never read twice, and a guess is never made, because everything taken
 * here is said back and can be refused.
 */
export function alsoSaid(flow: Flow, step: StepId, text: string, a: Answers, ctx: TalkCtx, plan: TalkPlan = {}): Partial<Answers> {
    const words = wordsOf(text);
    const out: Partial<Answers> = {};
    const open = (s: StepId) => s !== step && !isAnswered(s, { ...a, ...out }) && stepsOf(flow, { ...a, ...out }, plan).includes(s);
    if (flow === "trip") {
        /* A whole trip said at once is read by the reader that reads one line of "Bol ke likho". */
        if (!["day", "vehicle", "from"].includes(step) || words.length < 3) { return out; }
        const line = understandFleet(text, ctx.today, { canTrip: true, vehicles: ctx.vehicles, trips: [], staff: ctx.staff }, { customers: ctx.customers, suppliers: [] }, {}, dayIn).find((l) => "kind" in l && l.kind === "trip");
        if (!line || !("kind" in line) || line.kind !== "trip") { return out; }
        if (open("vehicle") && line.vehicleId && !line.vehicleMust) { out.vehicleId = line.vehicleId; }
        if (open("from") && line.from && line.to) { out.from = line.from; out.to = line.to; }
        if (open("customer") && line.party && (line.partyChoices?.length ?? 0) <= 1) { out.customer = line.party; }
        if (open("load") && (line.quantity || line.material)) { out.load = { quantity: line.quantity, unit: line.quantity ? line.unit || "ton" : "", material: line.material }; }
        if (open("freight") && line.amountPaise > 0) {
            out.freightPaise = line.amountPaise;
            if (line.mode === "received") { out.mode = "received"; out.way = line.way; }
            if (line.mode === "credit" && (out.customer ?? a.customer)) { out.mode = "credit"; }
        }
        if (open("driver") && line.driverId && words.some((w) => ctx.staff.some((p) => p.id === line.driverId && soundKey(p.name.split(/\s+/)[0]) === soundKey(w)))) { out.driverId = line.driverId; }
        return out;
    }
    const ALLOWED: Readonly<Partial<Record<StepId, readonly StepId[]>>> = {
        side: ["amount", "day", "category", "way"], amount: ["day", "category", "way"], category: ["way", "day"],
        who: ["what", "amount", "way", "day"], what: ["amount", "way", "day"],
        worker: flow === "attend" ? ["mark", "day"] : ["pay", "amount", "way", "day"], pay: ["amount", "way", "day"], member: flow === "milk" ? ["shift", "day"] : [], which: ["day"], mark: ["day"], mname: ["deals"], job: ["amount", "way", "day"], client: ["amount"],
    };
    const may = (s: StepId) => (ALLOWED[step] ?? []).includes(s) && open(s);
    /* The day and its time come out first, so "27 tareekh ko 500" is 500 rupees on the 27th. */
    const timed = readTime(words);
    const dated = dayIn((timed ? timed.rest : words).filter((w) => !NOW.includes(w)).join(" "), ctx.today);
    const saidDay = dated.day !== null || timed !== null || words.some((w) => NOW.includes(w));
    const rest = wordsOf(dated.rest);
    if (may("day") && saidDay) { const d = readDay(words, ctx.today, ctx.now); if (d) { Object.assign(out, d); } }
    if (may("what")) { const r = readAnswer("what", text, a, ctx); if (r.ok) { Object.assign(out, r.patch); } }
    if (may("pay")) { const r = readAnswer("pay", text, a, ctx); if (r.ok) { Object.assign(out, r.patch); } }
    if (may("shift")) { const r = readAnswer("shift", text, a, ctx); if (r.ok) { Object.assign(out, r.patch); } }
    if (may("mark") && (any(words, PRESENT) || any(words, ABSENT) || any(words, HALF))) { const r = readAnswer("mark", text, a, ctx); if (r.ok) { Object.assign(out, r.patch); } }
    if (may("deals")) { const r = readAnswer("deals", text, a, ctx); if (r.ok) { Object.assign(out, r.patch); } }
    if (may("amount")) { const amount = amountIn(rest); if (amount) { out.amountPaise = amount.paise; } }
    const side = out.side ?? a.side;
    if (may("category") && side) {
        /* Only a name that is on the list, said whole or by its everyday word; a new name is asked for, never assumed. */
        const named = rest.filter((w) => !/^\d/.test(w) && !IN_WORDS.includes(w) && !OUT_WORDS.includes(w) && !UPI.includes(w) && !CASH.includes(w) && !["rupaye", "rupay", "rupees", "rs", "रुपये", "रुपए"].includes(w));
        const r = named.length > 0 ? readCategory(named, named.join(" "), side, ctx) : null;
        if (r?.ok && !r.patch.category?.fresh) { Object.assign(out, r.patch); }
    }
    if (may("way")) {
        if (any(words, UPI)) { out.way = "upi"; } else if (any(words, CASH)) { out.way = "cash"; }
    }
    return out;
}

/** What somebody wants to write, from the first thing they say on the Home button. Null when it cannot be told. */
export function flowOf(text: string, ctx: TalkCtx, canTrip: boolean): { flow: Flow; said: Partial<Answers> } | null {
    const words = wordsOf(text);
    if (words.length === 0) { return null; }
    const names0 = words.filter((w) => !FILLER.has(w) && !/^\d/.test(w));
    /* Finishing a trip, before "trip" is taken for a new one. */
    if (canTrip && (ctx.openTrips?.length ?? 0) > 0 && any(words, DONE_WORDS) && (any(words, ["trip", "ट्रिप", "gaadi", "gadi", "गाड़ी"]) || readVehicle(words, ctx.vehicles).ok)) {
        const which = readAnswer("which", words.filter((w) => !DONE_WORDS.includes(w) && !["ho", "gayi", "gaya", "kar", "karo", "do", "karni", "hai"].includes(w)).join(" "), {}, ctx);
        const said: Partial<Answers> = which.ok ? which.patch : {};
        return { flow: "close", said: { ...said, ...(said.tripId ? alsoSaid("close", "which", text, said, ctx) : {}) } };
    }
    /* Attendance: the word, or a worker with "chutti". */
    if (ctx.staff.length > 0 && any(words, ATTEND_WORDS)) {
        const who = partyMatches(names0.filter((w) => !ATTEND_WORDS.includes(w)), ctx.staff);
        const said: Partial<Answers> = who.length === 1 ? { worker: { id: who[0].id, name: who[0].name } } : {};
        return { flow: "attend", said: { ...said, ...(said.worker ? alsoSaid("attend", "worker", text, said, ctx) : {}) } };
    }
    if (ctx.members !== undefined && any(words, ["bill", "बिल"])) {
        const who = partyMatches(names0.filter((w) => w !== "bill" && !MILK_WORDS.includes(w)), ctx.members);
        return { flow: "milkbill", said: who.length === 1 ? { member: { id: who[0].id, name: who[0].name } } : {} };
    }
    if (ctx.members !== undefined && any(words, NEW_WORDS) && any(words, ["grahak", "customer", "kisan", "farmer", "member", "ग्राहक", "किसान"])) { return { flow: "newmember", said: {} }; }
    /* S151: a freelancer's own words. Money that came from a client with a job open is that job's, never a second income beside it. */
    if (ctx.jobs !== undefined) {
        const came = any(words, IN_WORDS) || any(words, ["diya", "diye", "bheja", "bheje", "payment", "दिया", "दिए", "भेजा", "भेजे", "पेमेंट"]);
        const cost = any(words, ["kharch", "kharcha", "kharche", "kharida", "expense", "spent", "खर्च", "खर्चा", "ख़र्च", "खरीदा", "ko", "को"]);
        const which = !cost ? readJob(words, ctx.jobs) : null;
        if (came && !cost && !any(words, UDHAAR) && which && (which.ok || which.why === "many")) {
            const said: Partial<Answers> = which.ok ? which.patch : {};
            return { flow: "workpay", said: { ...said, ...alsoSaid("workpay", "job", text, said, ctx) } };
        }
        if (any(words, WORK_WORDS) && !came && !cost) {
            const about = words.filter((w) => !WORK_WORDS.includes(w) && !NEW_WORDS.includes(w) && !["likho", "likhna", "hai", "karo", "लिखो", "लिखना"].includes(w));
            const people = partyMatches(about.filter((w) => !FILLER.has(w) && !/^\d/.test(w)), ctx.customers);
            const said: Partial<Answers> = people.length === 1 ? { client: { id: people[0].id, name: people[0].name } } : {};
            const fee = amountIn(about);
            return { flow: "work", said: { ...said, ...(fee ? { amountPaise: fee.paise } : {}) } };
        }
    }
    const trip = canTrip && (any(words, ["trip", "ट्रिप"]) || understandFleet(text, ctx.today, { canTrip: true, vehicles: ctx.vehicles, trips: [], staff: ctx.staff }, { customers: ctx.customers, suppliers: [] }, {}, dayIn).some((l) => "kind" in l && l.kind === "trip"));
    if (trip) { return { flow: "trip", said: alsoSaid("trip", "day", text, {}, ctx) }; }
    const names = words.filter((w) => !FILLER.has(w) && !/^\d/.test(w));
    /* A dairy's milk: the word, or a quantity with somebody on the round. */
    const onRound = partyMatches(names.filter((w) => !MILK_WORDS.includes(w)), ctx.members ?? []);
    if ((ctx.members?.length ?? 0) > 0 && (any(words, MILK_WORDS) || (onRound.length === 1 && !amountIn(words.filter((w) => !["litre", "liter"].includes(w))) ))) {
        const said: Partial<Answers> = onRound.length === 1 ? { member: { id: onRound[0].id, name: onRound[0].name } } : {};
        if (said.member) { const ml = readMilk(words.filter((w) => !USUAL.includes(w)), undefined, undefined); if (ml !== null && words.some((w) => /^\d/.test(w) || PART[w] !== undefined)) { said.ml = ml; } }
        return { flow: "milk", said: { ...said, ...alsoSaid("milk", "member", text, said, ctx) } };
    }
    /* A worker's advance, salary or allowance: his name, or the word for it. */
    const workers = partyMatches(names, ctx.staff);
    const payWord = (Object.values(PAY_WORDS) as ReadonlyArray<readonly string[]>).some((list) => any(words, list));
    if (ctx.staff.length > 0 && (payWord || (workers.length === 1 && amountIn(words) !== null && partyMatches(names, ctx.customers).length === 0))) {
        const said: Partial<Answers> = workers.length === 1 ? { worker: { id: workers[0].id, name: workers[0].name } } : {};
        const pay = readAnswer("pay", text, {}, ctx);
        if (pay.ok) { Object.assign(said, pay.patch); }
        return { flow: "staff", said: { ...said, ...alsoSaid("staff", said.pay ? "pay" : "worker", text, said, ctx) } };
    }
    const people = partyMatches(names, ctx.customers);
    if (any(words, UDHAAR) || (ctx.personal && (any(words, GAVE_BACK) || any(words, ["karz", "karza", "loan", "कर्ज", "कर्ज़"]))) || (people.length === 1 && any(words, GOT))) {
        const said: Partial<Answers> = people.length === 1 ? { who: people[0] } : {};
        /* "Udhaar" alone says whose book it is, not which way the money went: that is asked. */
        const what = any(words, GOT) || any(words, TOOK) || any(words, GAVE_BACK) || any(words, GOODS) ? readAnswer("what", text, {}, ctx) : null;
        if (what?.ok) { Object.assign(said, what.patch); }
        return { flow: "khata", said: { ...said, ...(said.what ? alsoSaid("khata", "what", text, said, ctx) : {}) } };
    }
    const out = any(words, OUT_WORDS); const into = any(words, IN_WORDS);
    const amount = amountIn(words);
    /* A thing money is spent on, said with an amount ("diesel 2000"), is an expense even without the word. */
    const spent = !out && !into && amount ? readCategory(words.filter((w) => !/^\d/.test(w)), text, "out", ctx) : null;
    const side: Side | null = out !== into ? (out ? "out" : "in") : spent?.ok && !spent.patch.category?.fresh ? "out" : null;
    if (!side && !any(words, ["entry", "likhna", "likho", "hisaab", "paisa", "paise", "एंट्री", "लिखना", "हिसाब", "पैसा", "पैसे"]) && !amount) { return null; }
    const said: Partial<Answers> = side ? { side } : {};
    return { flow: "money", said: { ...said, ...(side ? alsoSaid("money", "side", text, said, ctx) : amount ? { amountPaise: amount.paise } : {}) } };
}

/* ---------------- S133: "the third one is wrong" ---------------- */

const NTH: ReadonlyArray<readonly string[]> = [
    ["pehla", "pahla", "pehli", "first", "1", "पहला", "पहली"], ["doosra", "dusra", "doosri", "second", "2", "दूसरा", "दूसरी"], ["teesra", "tisra", "teesri", "third", "3", "तीसरा", "तीसरी"],
    ["chautha", "chauthi", "fourth", "4", "चौथा", "चौथी"], ["paanchva", "panchva", "paanchwa", "panchwa", "fifth", "5", "पाँचवा", "पांचवा", "पाँचवाँ"], ["chhatha", "chhata", "chatha", "sixth", "6", "छठा"],
    ["saatva", "satva", "saatwa", "seventh", "7", "सातवा", "सातवाँ"], ["aathva", "athva", "aathwa", "eighth", "8", "आठवा", "आठवाँ"], ["nauva", "nauwa", "ninth", "9", "नौवा", "नौवाँ"],
];
const NAMED: Readonly<Record<StepId, readonly string[]>> = {
    day: ["tareekh", "tarikh", "date", "din", "samay", "time", "तारीख", "दिन", "समय"], vehicle: ["gaadi", "gadi", "truck", "vehicle", "गाड़ी", "गाडी"], truck: ["gaadi", "gadi", "truck", "vehicle", "गाड़ी", "गाडी"],
    from: ["kahan se", "shuru"], to: ["kahan tak", "pahunch"], customer: ["party", "customer", "grahak", "पार्टी", "ग्राहक"], who: ["customer", "naam", "grahak", "ग्राहक", "नाम"],
    load: ["maal", "wazan", "load", "माल", "वज़न", "वजन"], freight: ["bhada", "bhaada", "freight", "kiraya", "भाड़ा", "भाडा", "किराया"], mode: ["udhaar", "mila"], driver: ["driver", "ड्राइवर"],
    what: ["entry"], amount: ["rakam", "amount", "rupaye", "paisa", "रकम", "रुपये", "पैसा"], way: ["cash", "online", "nakad", "upi", "नकद", "ऑनलाइन"], side: ["aaya", "gaya", "आया", "गया"],
    category: ["category", "cheez", "naam", "कैटेगरी", "चीज़", "चीज"],
    kind: ["gaay", "bhains", "गाय", "भैंस"], which: ["trip", "gaadi", "ट्रिप", "गाड़ी"], mark: ["hazri", "haziri", "हाज़िरी"], mname: ["naam", "नाम"], deals: ["bechte", "kharidte"], morning: ["subah", "सुबह"], evening: ["shaam", "शाम"], rate: ["rate", "bhav", "bhaav", "रेट", "भाव"],
    client: ["client", "naam", "क्लाइंट", "नाम"], title: ["kaam", "काम"], due: ["tareekh", "tarikh", "date", "तारीख"], job: ["kaam", "client", "काम"],
    worker: ["naam", "staff", "driver", "नाम", "ड्राइवर"], pay: ["advance", "salary", "bhatta"], member: ["naam", "नाम"], litres: ["doodh", "litre", "matra", "दूध", "लीटर", "मात्रा"], fat: ["fat", "फैट"], shift: ["subah", "shaam", "सुबह", "शाम"],
};
const WRONG = [...NO, "badlo", "badal", "badalna", "change", "sahi karo", "theek karo", "बदलो", "बदल", "बदलना"];

/**
 * On the last page: which answer is to be changed, and what was said for
 * it. "Teesra galat hai, 600 hona chahiye" is the third answer and "600";
 * "tareekh badlo" is the date and nothing. Null when no answer was named.
 */
export function whichStep(text: string, steps: readonly StepId[]): { step: StepId; rest: string } | null {
    const words = wordsOf(text);
    if (!words.some((w) => WRONG.includes(w)) && !words.some((w) => NTH.some((n) => n.includes(w) && !/^\d$/.test(w)))) { return null; }
    const drop = new Set<number>();
    words.forEach((w, i) => { if (WRONG.includes(w) || ["hai", "h", "number", "no", "wala", "wali", "hona", "chahiye", "karo", "kar", "do", "ki", "jagah", "है", "नंबर", "वाला", "होना", "चाहिए", "करो", "की", "जगह"].includes(w)) { drop.add(i); } });
    let step: StepId | null = null;
    /* A bare digit counts as "number three" only when it comes first or beside the word "number". */
    const nth = words.findIndex((w, i) => NTH.some((n) => n.includes(w)) && (!/^\d$/.test(w) || i === 0 || words[i + 1] === "number" || words[i - 1] === "number" || words[i + 1] === "नंबर" || words[i - 1] === "नंबर"));
    if (nth >= 0) { const index = NTH.findIndex((n) => n.includes(words[nth])); if (steps[index]) { step = steps[index]; drop.add(nth); } }
    if (!step) {
        const at = words.findIndex((w) => steps.some((s) => NAMED[s].includes(w)));
        if (at >= 0) { step = steps.find((s) => NAMED[s].includes(words[at])) ?? null; drop.add(at); }
    }
    return step ? { step, rest: words.filter((_, i) => !drop.has(i)).join(" ") } : null;
}

/** The questions a set of answers belongs to, in the order they are asked; a route said whole is one answer. */
export function stepsIn(flow: Flow, patch: Partial<Answers>, a: Answers, plan: TalkPlan = {}): StepId[] {
    return stepsOf(flow, { ...a, ...patch }, plan).filter((s) => patch[KEY[s]] !== undefined && !(s === "to" && patch.from !== undefined));
}
