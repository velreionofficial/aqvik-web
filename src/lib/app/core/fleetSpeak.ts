/* eslint-disable @typescript-eslint/ban-ts-comment -- a word-for-word copy of the app's file; see the note below */
// @ts-nocheck - copied word for word from the app, whose compiler does not ask for a check on every list read; the app's own tests and this site's cover it.
/**
 * S129: a whole trip said in one breath (the app's features/galla/fleetSpeak.ts),
 * copied for the website. It cuts what was said into one line per amount, hears
 * the vehicle by its number, knows a new trip, its costs, the driver's money and
 * the customer's payment, and hands back every "which one?" instead of guessing.
 * Change both together. Pure.
 */
import {
    amountIn, EXPENSE, EXPENSE_KIND, GOODS, has, isAction, PAID_TO, PAID_US, partyMatches, parseSentence, SALE,
    sentences, soundKey, UDHAAR, UPI, type Party, type PayWay, type SpeakAction, type SpeakPackOptions, type SpeakQuestion,
} from "./speak.ts";

export interface FleetVehicle { id: string; number: string }
export interface FleetTrip { id: string; number: string; vehicleId: string; customerId: string; driverId: string; from: string; to: string; open: boolean }
export interface FleetStaff extends Party { role: "driver" | "khalasi" | "other"; vehicleId: string }
/** What the owner has: empty lists for a business with no vehicles. `trips`: whether a new trip may be understood at all. */
export interface Fleet { vehicles: readonly FleetVehicle[]; trips: readonly FleetTrip[]; staff: readonly FleetStaff[]; canTrip: boolean }
export const NO_FLEET: Fleet = { vehicles: [], trips: [], staff: [], canTrip: false };

/** A trip already on the books, or the new one said earlier in the same breath (its place in the list). */
export type TripRef = { id: string } | { fresh: number };
export type FreightMode = "credit" | "received" | "later";
export type StaffSaid = "advance" | "salary" | "bhatta" | "returned";

interface FleetBase {
    text: string; note: string; amountPaise: number; way: PayWay;
    /** "" when no vehicle is known. */
    vehicleId: string;
    /** Vehicles it could be. `vehicleMust`: the number said fits more than one, so one has to be chosen. */
    vehicleChoices?: string[]; vehicleMust?: boolean;
    trip: TripRef | null;
    /** The vehicle has more than one open trip. */
    tripChoices?: string[];
    party?: Party; partyChoices?: Party[];
}
export interface NewTrip extends FleetBase { kind: "trip"; from: string; to: string; mode: FreightMode; driverId: string; quantity: string; unit: string; material: string }
export interface TripCost extends FleetBase { kind: "cost"; category: string; paidBy: "owner" | "driver"; driverId: string }
export interface StaffPay extends FleetBase { kind: "staff"; action: StaffSaid; party: Party }
/** The customer's money for a trip. */
export interface TripGot extends FleetBase { kind: "got"; party: Party; /** Nobody was named ("bhada 5000 mila"): it is the trip's own customer, whoever that turns out to be. */ follows?: boolean }
/** Freight in hand with nobody named. */
export interface TripFreight extends FleetBase { kind: "freight" }
export type FleetLine = NewTrip | TripCost | StaffPay | TripGot | TripFreight;
export type AnyLine = FleetLine | SpeakAction | SpeakQuestion;

const FLEET_KINDS: readonly string[] = ["trip", "cost", "staff", "got", "freight"];
export const isFleetLine = (x: object): x is FleetLine => FLEET_KINDS.includes((x as { kind?: string }).kind ?? "");
/** Something on the line still has to be chosen before it can be written. */
export function mustChoose(line: object): boolean {
    const x = line as { partyChoices?: Party[]; vehicleMust?: boolean; vehicleId?: string };
    return (x.partyChoices?.length ?? 0) > 1 || (x.vehicleMust === true && !x.vehicleId);
}

/* ---------------- the words ---------------- */

const GAADI = ["gaadi", "gadi", "gaari", "gari", "truck", "trak", "vehicle", "number", "no", "no.", "गाड़ी", "गाडी", "ट्रक", "नंबर", "नम्बर"];
const FROM = ["se", "से"];
const UNTIL = ["tak", "तक"];
const BY = ["ne", "ने"];
const TO = ["ko", "को"];
const OF = ["ka", "ki", "ke", "का", "की", "के", "par", "pe", "पर", "पे", "khata", "khate", "खाता", "खाते"];
const JI = ["ji", "जी", "bhai", "भाई", "sahab", "saheb", "साहब", "babu", "बाबू", "seth", "सेठ"];
export const FARE = ["bhada", "bhaada", "bhara", "freight", "kiraya", "भाड़ा", "भाडा", "भाड़े", "भाडे", "किराया", "फ्रेट"];
export const UNIT_WORDS: Readonly<Record<string, string>> = {
    ton: "ton", tan: "ton", tonne: "ton", "टन": "ton", mt: "ton", cft: "cft", "सीएफटी": "cft", quintal: "quintal", kuntal: "quintal", "क्विंटल": "quintal", "कुंतल": "quintal",
    kg: "kg", kilo: "kg", "किलो": "kg", bag: "bag", bags: "bag", bora: "bag", bori: "bag", "बोरा": "bag", "बोरी": "bag", "बैग": "bag", brass: "brass", "ब्रास": "brass",
};
/** A number before one of these is a count, never rupees. */
const NOT_MONEY = ["din", "दिन", "km", "kilometer", "kilometre", "किलोमीटर", "litre", "liter", "ltr", "लीटर", "baje", "बजे", "trip", "trips", "ट्रिप", "chakkar", "चक्कर", "phera", "फेरा", "nag", "piece", "pcs"];
const MATERIAL = ["gitti", "balu", "ret", "reti", "baalu", "cement", "eent", "int", "sariya", "saria", "chips", "stone", "morang", "moram", "mitti", "koyla", "coal", "rodi", "bajri", "dust",
    "anaj", "gehu", "gehun", "dhan", "chawal", "aalu", "pyaz", "maal", "saman", "samaan", "parcel", "गिट्टी", "बालू", "रेत", "सीमेंट", "ईंट", "सरिया", "चिप्स", "पत्थर", "मोरंग", "मिट्टी", "कोयला", "गेहूं", "धान", "चावल", "आलू", "प्याज", "माल", "सामान"];
const GOT_WORDS = ["mila", "mile", "mil", "aaya", "aaye", "liya", "liye", "cash", "nakad", "naqad", "jama", "मिला", "मिले", "आया", "लिया", "नकद", "जमा", ...UPI];
const STAFF_WORDS: Readonly<Record<Exclude<StaffSaid, "returned">, readonly string[]>> = {
    advance: ["advance", "adwans", "advans", "adv", "peshgi", "एडवांस", "एडवान्स", "पेशगी"],
    salary: ["salary", "tankha", "tankhwah", "tankhah", "pagar", "pagaar", "vetan", "सैलरी", "तनख्वाह", "तनखा", "पगार", "वेतन"],
    bhatta: ["bhatta", "khuraki", "khoraki", "khurak", "khuraak", "भत्ता", "खुराकी", "खुराक"],
};
const BACK = ["wapas", "vapas", "lautaye", "lautaya", "lauta", "jama", "वापस", "लौटाए", "लौटाया", "जमा"];
const ROLE: Readonly<Record<string, FleetStaff["role"]>> = { driver: "driver", "ड्राइवर": "driver", "ड्राईवर": "driver", khalasi: "khalasi", helper: "khalasi", "खलासी": "khalasi", "हेल्पर": "khalasi" };
/** After an amount these only finish its line: how it was paid, and the verb. */
const TAIL = new Set<string>([
    "rupaye", "rupay", "rupaya", "rupees", "rupee", "rs", "rs.", "रुपये", "रुपए", "रुपया", "cash", "nakad", "naqad", "नकद", ...UPI, ...UDHAAR, ...PAID_TO, ...PAID_US, ...EXPENSE, ...OF, ...JI,
    "hua", "hue", "hui", "hai", "tha", "the", "laga", "lage", "lagi", "bhara", "bharwaya", "dalwaya", "dala", "dali", "liya", "liye", "kiya", "kiye", "de", "diya",
    "हुआ", "हुए", "है", "था", "लगा", "लगे", "भरा", "भरवाया", "डलवाया", "डाला", "लिया", "किया",
]);

/** Said around a route without being part of a place. */
const NOISE = ["trip", "trips", "nayi", "naya", "new", "ek", "load", "chali", "chala", "bheja", "bheji", "aaj", "ट्रिप", "नई", "नया", "एक", "लोड", "चली", "चला", "भेजा", "भेजी"];
const isNumber = (w: string) => /^\d[\d,]*(\.\d{1,2})?k?$/.test(w);
const plate = (w: string) => w.toUpperCase().replace(/[^A-Z0-9]/g, "");
const title = (w: string) => (/^[a-z]/.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : w);

/* ---------------- the vehicle said ---------------- */

/** The vehicle named at `i`: the whole plate (even said in pieces), or the digits it ends with. */
function vehicleAt(words: readonly string[], i: number, vehicles: readonly FleetVehicle[], strong: boolean, otherNumber: boolean): { ids: string[]; used: number } | null {
    for (let n = Math.min(4, words.length - i); n >= 1; n -= 1) {
        const joined = plate(words.slice(i, i + n).join(""));
        if (joined.length >= 6 && vehicles.some((v) => v.id === joined)) { return { ids: [joined], used: n }; }
    }
    const w = words[i];
    if (!/^\d{3,4}$/.test(w)) { return null; }
    const ids = vehicles.filter((v) => v.id.endsWith(w)).map((v) => v.id);
    if (ids.length === 0) { return null; }
    /* "0847" is no amount; "gaadi 847" says so itself; four digits beside another number are the plate. */
    return strong || w.startsWith("0") || (w.length === 4 && otherNumber) ? { ids, used: 1 } : null;
}

type Token = { w: string; veh?: string[]; amount?: number; skip?: boolean };

/** The words with each vehicle, amount and count marked. `amount`: how many words it runs. */
function tokens(words: readonly string[], vehicles: readonly FleetVehicle[]): Token[] {
    const out: Token[] = [];
    const numbers = words.filter(isNumber).length;
    for (let i = 0; i < words.length; i += 1) {
        const w = words[i];
        const strong = GAADI.includes(w) && i + 1 < words.length;
        const veh = vehicles.length > 0 ? vehicleAt(words, strong ? i + 1 : i, vehicles, strong, numbers > 1) : null;
        if (veh) { out.push({ w: words.slice(i, i + veh.used + (strong ? 1 : 0)).join(" "), veh: veh.ids }); i += veh.used + (strong ? 1 : 0) - 1; continue; }
        if (isNumber(w) && (UNIT_WORDS[words[i + 1]] !== undefined || NOT_MONEY.includes(words[i + 1]))) { out.push({ w, skip: true }, { w: words[i + 1], skip: true }); i += 1; continue; }
        const amount = amountIn(words.slice(i));
        /* "do" alone is "give", not two rupees: a number word counts only with its "sau" or "hazaar". */
        if (amount && amount.at === 0 && (isNumber(w.replace(/^rs\.?|^₹|\/-$/g, "")) || amount.used > 1)) {
            out.push({ w: words.slice(i, i + amount.used).join(" "), amount: amount.used }); i += amount.used - 1; continue;
        }
        out.push({ w });
    }
    return out;
}

/* ---------------- one line per amount ---------------- */

interface Clause { words: string[]; veh: string[] | null }

function cut(list: readonly Token[], isWhat: (w: string) => boolean, isName: (w: string) => boolean, whatAfter: boolean): Clause[] {
    const out: Clause[] = [];
    let cur: Clause & { amount: boolean; what: boolean } = { words: [], veh: null, amount: false, what: false };
    const close = () => { if (cur.words.length > 0 || cur.veh) { out.push({ words: cur.words, veh: cur.veh }); } cur = { words: [], veh: null, amount: false, what: false }; };
    /** A name after the amount belongs to it only as "Sanjay ji udhaar" or "Sanjay ji ka"; "Sanjay ji ne ..." begins the next line. */
    const nameEnds = (i: number): number => {
        let j = i;
        while (j < list.length && !list[j].veh && list[j].amount === undefined && (isName(list[j].w) || JI.includes(list[j].w))) { j += 1; }
        const next = list[j];
        return j > i && (next === undefined || (!next.veh && next.amount === undefined && (UDHAAR.includes(next.w) || OF.includes(next.w)))) ? j : -1;
    };
    for (let i = 0; i < list.length; i += 1) {
        const t = list[i];
        if (t.veh) { if (cur.amount) { close(); } cur.veh = t.veh; continue; }
        if (t.amount !== undefined) {
            if (cur.amount) { close(); }
            cur.words.push(t.w); cur.amount = true;
            let j = i + 1;
            while (j < list.length && !list[j].veh && list[j].amount === undefined) {
                const w = list[j].w;
                if (list[j].skip || TAIL.has(w)) { cur.words.push(w); j += 1; continue; }
                const end = isName(w) ? nameEnds(j) : -1;
                if (end > 0) { for (; j < end; j += 1) { cur.words.push(list[j].w); } continue; }
                /* "Mahesh ko 2000 advance Sanjay ji ne ...": a word that names the amount, with no amount of its own after it, is this line's. */
                const next = list[j + 1];
                const alone = next === undefined || next.veh !== undefined || (next.amount === undefined && !isWhat(next.w));
                if (!cur.what && isWhat(w) && (whatAfter || alone)) { cur.words.push(w); cur.what = true; j += 1; continue; }
                break;
            }
            i = j - 1;
            continue;
        }
        if (cur.amount) { close(); }
        if (isWhat(t.w)) { cur.what = true; }
        cur.words.push(t.w);
    }
    /* Words left after the last amount say more about it. */
    if (!cur.amount && cur.words.length > 0 && out.length > 0 && !cur.veh) { out[out.length - 1].words.push(...cur.words); cur.words = []; }
    close();
    return out;
}

/** Both ways of ordering the words are tried; the one that leaves fewer lines without a meaning is kept. */
function clausesOf(list: readonly Token[], isWhat: (w: string) => boolean, isName: (w: string) => boolean): Clause[] {
    if (list.filter((t) => t.amount !== undefined).length < 2) { return cut(list, isWhat, isName, true).reduce<Clause[]>((all, c) => (all.length === 0 ? [c] : [{ words: [...all[0].words, ...c.words], veh: c.veh ?? all[0].veh }]), []); }
    const meaning = (c: Clause) => c.words.some((w) => isWhat(w) || isName(w) || FROM.includes(w) || UDHAAR.includes(w) || SALE.includes(w));
    const score = (cs: Clause[]) => cs.reduce((s, c) => s + (c.words.length === 0 ? 0 : meaning(c) ? 1 : -1), 0);
    const before = cut(list, isWhat, isName, false); const after = cut(list, isWhat, isName, true);
    return score(after) > score(before) ? after : before;
}

/* ---------------- a new trip ---------------- */

interface Route { from: string; to: string; start: number; end: number }

/** "gaya se darbhanga", "bihar sharif se patna tak": up to two words each side of "se", none of them a number, a name or a known word. */
function routeIn(words: readonly string[], blocked: (w: string) => boolean): Route | null {
    for (let i = 1; i < words.length - 1; i += 1) {
        if (!FROM.includes(words[i])) { continue; }
        const place = (w: string | undefined) => w !== undefined && !isNumber(w) && !blocked(w);
        if (!place(words[i - 1]) || !place(words[i + 1])) { continue; }
        const start = place(words[i - 2]) ? i - 2 : i - 1;
        let end = place(words[i + 2]) ? i + 2 : i + 1;
        const to = words.slice(i + 1, end + 1);
        if (UNTIL.includes(words[end + 1])) { end += 1; }
        return { from: words.slice(start, i).map(title).join(" "), to: to.map(title).join(" "), start, end };
    }
    return null;
}

/* ---------------- everything said ---------------- */

interface Carry { vehicleId: string; vehicleChoices?: string[]; vehicleMust?: boolean; trip: TripRef | null; tripChoices?: string[] }

export interface FleetPeople { customers: readonly Party[]; suppliers: readonly Party[] }

/** The day said in a sentence and the sentence without it, as `dayIn` of the easy entry gives it. */
export type DayReader = (sentence: string, today: string) => { day: string | null; rest: string };

/**
 * Everything understood from what was said, a line each with its day. A day, a vehicle and a new trip said once
 * hold for the lines after them.
 */
export function understandFleet(text: string, today: string, fleet: Fleet, people: FleetPeople, options: SpeakPackOptions, dayIn: DayReader): Array<AnyLine & { day: string }> {
    const out: Array<AnyLine & { day: string }> = [];
    const staffIds = new Set(fleet.staff.map((s) => s.id));
    const customers = people.customers.filter((c) => !staffIds.has(c.id));
    const expenseKeys = [...(options.extraExpense ?? []), ...EXPENSE_KIND].flatMap(([keys]) => keys);
    const whatWords = new Set<string>([...expenseKeys, ...(options.saleWords ?? []), ...SALE, ...GOODS, ...FARE, ...Object.values(STAFF_WORDS).flat()]);
    const nameKeys = new Set([...customers, ...people.suppliers, ...fleet.staff].flatMap((p) => p.name.split(/\s+/).map(soundKey)).filter((k) => k.length >= 2));
    const isName = (w: string) => { const k = soundKey(w); return k.length >= 2 && nameKeys.has(k); };
    const isWhat = (w: string) => whatWords.has(w) || ROLE[w] !== undefined;
    const openOf = (vehicleId: string) => fleet.trips.filter((t) => t.open && t.vehicleId === vehicleId);
    const carry: Carry = { vehicleId: "", trip: null };
    const setVehicle = (ids: readonly string[]) => {
        carry.vehicleId = ids.length === 1 ? ids[0] : ""; carry.vehicleChoices = ids.length > 1 ? [...ids] : undefined; carry.vehicleMust = ids.length > 1;
        const open = ids.length === 1 ? openOf(ids[0]) : [];
        carry.trip = open.length === 1 ? { id: open[0].id } : null; carry.tripChoices = open.length > 1 ? open.map((t) => t.id) : undefined;
    };
    /* An owner of one vehicle never has to say which. */
    if (fleet.vehicles.length === 1) { setVehicle([fleet.vehicles[0].id]); }
    let day = today;
    for (const sentence of sentences(text)) {
        const found = dayIn(sentence, today);
        if (found.day) { day = found.day; }
        const words = found.rest.split(/\s+/).filter(Boolean);
        const list = clausesOf(tokens(words, fleet.vehicles), isWhat, isName);
        /* "diesel 9500 gaadi 0847": a vehicle said last is the vehicle of what was said before it. */
        const last = list[list.length - 1];
        if (list.length > 1 && last.words.length === 0 && last.veh && !list[list.length - 2].veh) { list[list.length - 2].veh = last.veh; list.pop(); }
        for (const clause of list) {
            if (clause.veh) { setVehicle(clause.veh); }
            if (clause.words.length === 0) { continue; }
            const line = readClause(clause.words, carry, fleet, customers, people.suppliers, options, { isName, isWhat, expenseKeys }, out);
            out.push({ ...line, day });
            if (isFleetLine(line) && line.kind === "trip") { carry.trip = { fresh: out.length - 1 }; carry.tripChoices = undefined; }
        }
    }
    return out;
}

function readClause(words: readonly string[], carry: Carry, fleet: Fleet, customers: readonly Party[], suppliers: readonly Party[], options: SpeakPackOptions,
    k: { isName: (w: string) => boolean; isWhat: (w: string) => boolean; expenseKeys: readonly string[] }, before: ReadonlyArray<AnyLine>): AnyLine {
    const text = words.join(" ");
    const way: PayWay = has(words, UPI) ? "upi" : "cash";
    const where = { vehicleId: carry.vehicleId, ...(carry.vehicleChoices ? { vehicleChoices: carry.vehicleChoices, vehicleMust: carry.vehicleMust } : {}), trip: carry.trip, ...(carry.tripChoices ? { tripChoices: carry.tripChoices } : {}) };
    /* A cost with no vehicle said, by an owner of several: asked, but it can be written without. */
    const askVehicle = !carry.vehicleId && !carry.vehicleChoices && fleet.vehicles.length > 1 ? { vehicleChoices: fleet.vehicles.map((v) => v.id) } : {};
    const driverOf = (vehicleId: string, trip: TripRef | null): string => {
        const onTrip = trip && "id" in trip ? fleet.trips.find((t) => t.id === trip.id)?.driverId : trip ? (before[trip.fresh] as NewTrip | undefined)?.driverId : "";
        if (onTrip) { return onTrip; }
        const usual = fleet.staff.filter((s) => s.role === "driver" && s.vehicleId === vehicleId && vehicleId !== "");
        return usual.length === 1 ? usual[0].id : "";
    };
    /* Counts ("30 ton", "2 din") are not rupees: they are read apart, and kept out of the amount. */
    const counts: Array<{ n: string; unit: string }> = [];
    const plain: string[] = [];
    for (let i = 0; i < words.length; i += 1) {
        if (isNumber(words[i]) && (UNIT_WORDS[words[i + 1]] !== undefined || NOT_MONEY.includes(words[i + 1]))) {
            if (UNIT_WORDS[words[i + 1]]) { counts.push({ n: words[i].replace(/,/g, ""), unit: UNIT_WORDS[words[i + 1]] }); }
            i += 1; continue;
        }
        plain.push(words[i]);
    }
    const pick = (list: readonly Party[], from: readonly string[] = plain): { party?: Party; partyChoices?: Party[] } => { const found = partyMatches(from, list); return found.length === 0 ? {} : { party: found[0], ...(found.length > 1 ? { partyChoices: found } : {}) }; };

    /* ---- a new trip ---- */
    const spending = has(plain, k.expenseKeys.filter((w) => !FARE.includes(w) && !GAADI.includes(w)));
    const route = fleet.canTrip && !spending ? routeIn(plain, (w) => k.isName(w) || k.isWhat(w) || TAIL.has(w) || GAADI.includes(w) || MATERIAL.includes(w) || NOISE.includes(w) || BY.includes(w) || TO.includes(w) || FROM.includes(w) || UNTIL.includes(w)) : null;
    if (route) {
        const rest = [...plain.slice(0, route.start), ...plain.slice(route.end + 1)];
        const amount = amountIn(rest.filter((w) => !GAADI.includes(w)));
        const who = pick(customers, rest);
        const mode: FreightMode = !amount ? "later" : has(rest, UDHAAR) && who.party ? "credit" : has(rest, GOT_WORDS) ? "received" : who.party ? "credit" : "later";
        const material = rest.find((w) => MATERIAL.includes(w));
        return {
            kind: "trip", text, note: text, amountPaise: amount?.paise ?? 0, way, vehicleId: carry.vehicleId,
            ...(carry.vehicleChoices ? { vehicleChoices: carry.vehicleChoices, vehicleMust: true } : !carry.vehicleId && fleet.vehicles.length > 1 ? { vehicleChoices: fleet.vehicles.map((v) => v.id), vehicleMust: true } : {}),
            trip: null, from: route.from, to: route.to, mode, driverId: driverOf(carry.vehicleId, null), quantity: counts[0]?.n ?? "", unit: counts[0]?.unit ?? "", material: material ? title(material) : "", ...who,
        };
    }

    const amount = amountIn(plain);
    /* ---- the driver and the staff ---- */
    const named = partyMatches(plain, fleet.staff) as FleetStaff[];
    const roleWord = plain.find((w) => ROLE[w] !== undefined);
    const byRole = roleWord && carry.vehicleId ? fleet.staff.filter((s) => s.role === ROLE[roleWord] && (s.vehicleId === carry.vehicleId || s.id === driverOf(carry.vehicleId, carry.trip))) : [];
    const said = (Object.keys(STAFF_WORDS) as Array<Exclude<StaffSaid, "returned">>).find((a) => has(plain, STAFF_WORDS[a]));
    const alsoCustomer = partyMatches(plain, customers).length > 0;
    const staff = named.length > 0 && (said || roleWord || !alsoCustomer) ? named : byRole.length === 1 ? byRole : [];
    const cost = (options.extraExpense ?? []).find(([keys, name]) => has(plain, keys) && !/Driver (pay|daily allowance)$/.test(name));
    if (amount && staff.length > 0 && !cost) {
        const at = plain.findIndex((w) => staff.some((s) => s.name.split(/\s+/).some((p) => soundKey(p) === soundKey(w))) || ROLE[w] !== undefined);
        const next = plain.slice(at + 1).find((w) => !JI.includes(w) && !k.isName(w));
        const gaveBack = !said && next !== undefined && (BY.includes(next) || FROM.includes(next)) && has(plain, [...BACK, ...PAID_US]);
        return { kind: "staff", text, note: text, amountPaise: amount.paise, way, ...where, action: gaveBack ? "returned" : said ?? "advance", party: staff[0], ...(staff.length > 1 ? { partyChoices: [...staff] } : {}) };
    }

    const base = parseSentence(plain.join(" "), customers, suppliers, options);
    if (!isAction(base)) {
        if (base.problem !== "who") { return { ...base, text }; }
        /* The name as it was said, to add it with one press. */
        const at = plain.findIndex((w) => TO.includes(w) || BY.includes(w) || FROM.includes(w));
        const name = at > 0 ? plain.slice(Math.max(0, at - 2), at).filter((w) => !isNumber(w) && !JI.includes(w) && !k.isWhat(w) && !TAIL.has(w)).map(title).join(" ") : "";
        return { ...base, text, ...(name ? { name } : {}) };
    }
    const fromList = base.kind === "udhaarGiven" || base.kind === "udhaarBack" ? customers : base.kind === "supplierPaid" || base.kind === "supplierCredit" ? suppliers : null;
    const action: SpeakAction = { ...base, text, note: text, ...(fromList ? pick(fromList) : {}) };
    const hasFleet = fleet.vehicles.length > 0;
    const tripCustomer = (ref: TripRef | null): string => (!ref ? "" : "id" in ref ? fleet.trips.find((t) => t.id === ref.id)?.customerId ?? "" : (before[ref.fresh] as NewTrip | undefined)?.party?.id ?? "");
    if (hasFleet && action.kind === "expense" && (action.expenseCategory ?? "").startsWith("Vehicle")) {
        /* "Mahesh ne toll 1200 diya", "driver ne diesel dalwaya": paid from the trip money in his hand. */
        const payerAt = plain.findIndex((w, i) => (ROLE[w] === "driver" || fleet.staff.some((s) => s.role === "driver" && s.name.split(/\s+/).some((p) => soundKey(p) === soundKey(w)))) && BY.includes(plain.slice(i + 1).find((x) => !JI.includes(x) && !k.isName(x)) ?? ""));
        const payer = payerAt < 0 ? "" : named.find((s) => s.role === "driver")?.id ?? driverOf(carry.vehicleId, carry.trip);
        return { kind: "cost", text, note: text, amountPaise: action.amountPaise, way, ...where, ...askVehicle, category: action.expenseCategory ?? "Vehicle", paidBy: payer ? "driver" : "owner", driverId: payer || driverOf(carry.vehicleId, carry.trip) };
    }
    if (hasFleet && action.kind === "udhaarBack" && action.party && carry.trip && tripCustomer(carry.trip) === action.party.id && !action.partyChoices) {
        return { kind: "got", text, note: text, amountPaise: action.amountPaise, way, ...where, party: action.party };
    }
    if (hasFleet && action.kind === "sale" && (carry.vehicleId || carry.trip)) {
        const id = tripCustomer(carry.trip);
        const who = id ? customers.find((c) => c.id === id) : undefined;
        return who ? { kind: "got", text, note: text, amountPaise: action.amountPaise, way, ...where, party: who, follows: true }
            : { kind: "freight", text, note: text, amountPaise: action.amountPaise, way, ...where };
    }
    return action;
}
