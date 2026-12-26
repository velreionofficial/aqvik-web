/**
 * AQVIK on the web (S109): the words of the signed-in pages' frame, Overview,
 * Entries, People and the entry form, in the app's three languages. The
 * detailed registers (trips, bills, fees...) are still in English. Pure.
 */
import type { NeedKey } from "./overview.ts";
import type { Tab } from "./tabs.ts";

export type Lang = "en" | "hn" | "hi";
export const LANGS: ReadonlyArray<[Lang, string]> = [["en", "English"], ["hn", "Hinglish"], ["hi", "हिंदी"]];
export const langFrom = (v: unknown): Lang => (v === "hn" || v === "hi" ? v : "en");

type T3 = readonly [en: string, hn: string, hi: string];
const at = (l: Lang) => (l === "en" ? 0 : l === "hn" ? 1 : 2);

const W = {
  newEntry: ["New entry", "Nayi entry", "नई एंट्री"], refresh: ["Refresh", "Refresh", "ताज़ा करें"], signOut: ["Sign out", "Sign out", "साइन आउट"],
  shared: ["Books shared with me", "Mere saath share kiye khate", "मेरे साथ साझा खाते"], menu: ["Menu", "Menu", "मेनू"], more: ["More", "Aur", "और"], home: ["Home", "Home", "होम"], close: ["Close", "Band karo", "बंद करें"],
  profile: ["Business", "Business", "कारोबार"], language: ["Language", "Bhasha", "भाषा"], website: ["aqvik.com", "aqvik.com", "aqvik.com"],
  gWork: ["Daily work", "Roz ka kaam", "रोज़ का काम"], gBooks: ["Books", "Hisaab", "हिसाब"], gMore: ["More", "Aur", "और"],
  today: ["Today", "Aaj", "आज"], in: ["Money in", "Paisa aaya", "पैसा आया"], out: ["Money out", "Paisa gaya", "पैसा गया"], lent: ["Udhaar given", "Udhaar diya", "उधार दिया"], back: ["Udhaar received", "Udhaar wapas", "उधार वापस"],
  cash: ["Cash and bank", "Cash aur bank", "नकद और बैंक"], left: ["Left this month", "Is mahine bacha", "इस महीने बचा"], over: ["Overspent this month", "Is mahine zyada kharch", "इस महीने ज़्यादा ख़र्च"],
  toGet: ["To receive", "Lena hai", "लेना है"], toGive: ["To pay", "Dena hai", "देना है"], nobody: ["Nobody", "Kisi se nahi", "किसी से नहीं"], nobodyGive: ["Nobody", "Kisi ko nahi", "किसी को नहीं"],
  needs: ["Needs you today", "Aaj ka kaam", "आज का काम"], flow: ["Money in and out", "Aaya aur gaya", "आया और गया"], days: ["14 days", "14 din", "14 दिन"], months: ["6 months", "6 mahine", "6 महीने"], table: ["Show as table", "Table mein dekho", "तालिका में देखें"], chart: ["Show as chart", "Chart mein dekho", "चार्ट में देखें"],
  recent: ["Recent entries", "Nayi entries", "हाल की एंट्री"], seeAll: ["See all", "Sab dekho", "सब देखें"], whoOwes: ["Who owes you", "Kisse lena hai", "किससे लेना है"], owes: ["Whom you owe", "Kisko dena hai", "किसको देना है"], remind: ["Remind", "Yaad dilao", "याद दिलाएँ"], received: ["Received", "Paisa mila", "पैसा मिला"],
  spent: ["Where money went this month", "Is mahine paisa kahan gaya", "इस महीने पैसा कहाँ गया"], other: ["Other", "Baaki", "बाकी"], accounts: ["Accounts", "Accounts", "खाते"], total: ["Total", "Total", "कुल"],
  noEntries: ["No entry yet. Press New entry to write the first one.", "Abhi koi entry nahi. Nayi entry dabakar pehli entry likho.", "अभी कोई एंट्री नहीं। नई एंट्री दबाकर पहली एंट्री लिखें।"], noSpend: ["Nothing spent this month.", "Is mahine kuch kharch nahi.", "इस महीने कुछ ख़र्च नहीं।"], noAccounts: ["No account here yet. Add one in the app.", "Abhi koi account nahi. App mein jodo.", "अभी कोई खाता नहीं। ऐप में जोड़ें।"], noDues: ["Nobody owes you anything.", "Kisi se kuch lena nahi hai.", "किसी से कुछ लेना नहीं है।"], noMatch: ["Nothing matches.", "Kuch nahi mila.", "कुछ नहीं मिला।"],
  amount: ["Amount", "Kitna paisa", "कितना पैसा"], account: ["Account", "Account", "खाता"], chooseAccount: ["Choose account", "Account chuno", "खाता चुनें"], date: ["Date", "Tareekh", "तारीख"], note: ["Note (optional)", "Note (zaroori nahi)", "नोट (ज़रूरी नहीं)"], forWhat: ["What for?", "Kis liye?", "किस लिए?"], person: ["Name", "Naam", "नाम"], phone: ["Phone (optional)", "Phone (zaroori nahi)", "फ़ोन (ज़रूरी नहीं)"], newName: ["New name, will be added", "Naya naam, jud jayega", "नया नाम, जुड़ जाएगा"], personal: ["Personal", "Personal", "निजी"],
  save: ["Save entry", "Entry save karo", "एंट्री सेव करें"], saving: ["Saving...", "Save ho raha hai...", "सेव हो रहा है..."], saved: ["Saved. It reaches the phone on its next sync.", "Save ho gaya. Phone mein agli sync par aa jayega.", "सेव हो गया। फ़ोन में अगली सिंक पर आ जाएगा।"], failed: ["Could not save. Try again.", "Save nahi hua. Phir se karo.", "सेव नहीं हुआ। फिर से करें।"], offline: ["No connection. Try again.", "Internet nahi hai. Phir se karo.", "इंटरनेट नहीं है। फिर से करें।"],
  pAmount: ["Enter the amount.", "Paisa likho.", "पैसा लिखें।"], pAccount: ["Choose the account.", "Account chuno.", "खाता चुनें।"], pPerson: ["Write or choose the name.", "Naam likho ya chuno.", "नाम लिखें या चुनें।"], pTooMuch: ["That is more than is due.", "Itna baaki nahi hai.", "इतना बाकी नहीं है।"], pSame: ["More than one person has this name. Choose one from the list.", "Is naam ke ek se zyada log hain. List se chuno.", "इस नाम के एक से ज़्यादा लोग हैं। सूची से चुनें।"],
  homeHint: ["Goes to Personal. The business's profit does not change.", "Personal mein jayega. Business ka munafa nahi badlega.", "निजी में जाएगा। कारोबार का मुनाफ़ा नहीं बदलेगा।"], creditHint: ["Goods given on credit. Cash does not change.", "Maal udhaar diya. Cash nahi ghatega.", "माल उधार दिया। नकद नहीं घटेगा।"],
  search: ["Search", "Khojo", "खोजें"], all: ["All", "Sab", "सब"], add: ["Add a person", "Naya naam jodo", "नया नाम जोड़ें"], addBtn: ["Add", "Jodo", "जोड़ें"], added: ["Added.", "Jud gaya.", "जुड़ गया।"], supplier: ["Supplier", "Supplier", "सप्लायर"], photo: ["Photo", "Photo", "फ़ोटो"], settled: ["Clear", "Barabar", "बराबर"],
  partial: ["The website shows the latest 1,000 entries, so older days may be missing here. The app has all of them.", "Website par nayi 1,000 entries dikhti hain, isliye purane din yahan kam ho sakte hain. App mein sab hain.", "वेबसाइट पर नई 1,000 एंट्री दिखती हैं, इसलिए पुराने दिन यहाँ कम हो सकते हैं। ऐप में सब हैं।"],
  loadFail: ["Could not load your data. Check your connection and try again.", "Data nahi khula. Internet dekho aur phir se karo.", "डेटा नहीं खुला। इंटरनेट देखें और फिर से करें।"], loading: ["Opening your AQVIK", "Aapka AQVIK khul raha hai", "आपका AQVIK खुल रहा है"],
} as const satisfies Record<string, T3>;
export type WordKey = keyof typeof W;
export const WORD_KEYS = Object.keys(W) as WordKey[];
export const word = (l: Lang, k: WordKey): string => W[k][at(l)];

const TABS: Record<Tab, T3> = {
  Overview: ["Home", "Home", "होम"], "Client work": ["Client work", "Client ka kaam", "क्लाइंट का काम"], "Job cards": ["Job cards", "Job cards", "जॉब कार्ड"], Milk: ["Milk", "Doodh", "दूध"], Fees: ["Fees", "Fees", "फ़ीस"], Crops: ["Crops", "Fasal", "फ़सल"],
  Bookings: ["Bookings", "Bookings", "बुकिंग"], Pattis: ["Sale pattis", "Sale patti", "बिक्री पट्टी"], Sites: ["Sites", "Sites", "साइट"], Entries: ["Entries", "Entries", "एंट्री"], Customers: ["Customers", "Customers", "ग्राहक"], Trips: ["Trips", "Trips", "ट्रिप"],
  Bills: ["Bills", "Bills", "बिल"], Vehicles: ["Vehicles", "Gaadiyan", "गाड़ियाँ"], Purchases: ["Purchases", "Maal kharida", "ख़रीदा माल"], Godowns: ["Godowns", "Godown", "गोदाम"], Attendance: ["Attendance", "Haazri", "हाज़िरी"], Report: ["Report", "Report", "रिपोर्ट"], Calculators: ["Calculators", "Calculators", "कैलकुलेटर"], Business: ["Business details", "Business ki jaankari", "कारोबार की जानकारी"],
};
const PEOPLE: T3 = ["People", "Udhaar log", "उधार वाले लोग"];
const RENT: T3 = ["Rent", "Kiraya", "किराया"];
/** A tab's name; at home "Customers" are people, and a landlord's fees are rent. */
export const tabWord = (l: Lang, tab: Tab, o: { business: boolean; packId: string }): string =>
  (tab === "Customers" && !o.business ? PEOPLE : tab === "Fees" && o.packId === "rental" ? RENT : TABS[tab])[at(l)];

/** `n` is a count and `r` an amount already written in rupees. */
const NEEDS: Record<NeedKey, (n: number, r: string) => T3> = {
  feesDue: (n, r) => [`${n} yet to pay, ${r}`, `${n} se lena baaki, ${r}`, `${n} से लेना बाकी, ${r}`],
  feesCharge: (n) => [`${n} not charged for this month`, `${n} ka is mahine ka charge baaki`, `${n} का इस महीने का चार्ज बाकी`],
  jobsLate: (n) => [`${n} job${n === 1 ? "" : "s"} late`, `${n} kaam late`, `${n} काम में देरी`],
  jobsReady: (n) => [`${n} ready to hand over`, `${n} taiyaar, dena baaki`, `${n} तैयार, देना बाकी`],
  jobsOpen: (n) => [`${n} in work`, `${n} par kaam chal raha hai`, `${n} पर काम चल रहा है`],
  hazri: (n) => [`Attendance not marked at ${n} site${n === 1 ? "" : "s"}`, `${n} site ki haazri baaki`, `${n} साइट की हाज़िरी बाकी`],
  wages: (_n, r) => [`Wages to pay ${r}`, `Mazdoori deni hai ${r}`, `मज़दूरी देनी है ${r}`],
  sites: (n) => [`${n} site${n === 1 ? "" : "s"} running`, `${n} site chal rahi hai`, `${n} साइट चल रही है`],
  arriving: (n) => [`${n} booking${n === 1 ? "" : "s"} today`, `Aaj ${n} booking`, `आज ${n} बुकिंग`],
  bookingDue: (n, r) => [`${n} booking${n === 1 ? "" : "s"} unpaid, ${r}`, `${n} booking ka baaki, ${r}`, `${n} बुकिंग का बाकी, ${r}`],
  milkBill: (n, r) => [`Milk not billed: ${n} homes, ${r}`, `Doodh ka bill baaki: ${n} ghar, ${r}`, `दूध का बिल बाकी: ${n} घर, ${r}`],
  milkToday: (n) => [`Milk written for ${n} today`, `Aaj ${n} ka doodh likha`, `आज ${n} का दूध लिखा`],
  trips: (n) => [`${n} trip${n === 1 ? "" : "s"} open`, `${n} trip chalu`, `${n} ट्रिप चालू`],
  workLate: (n) => [`${n} payment${n === 1 ? "" : "s"} late`, `${n} payment late`, `${n} भुगतान में देरी`],
  work: (n, r) => [`${n} to be paid, ${r}`, `${n} ka paisa aana baaki, ${r}`, `${n} का पैसा आना बाकी, ${r}`],
  low: (n) => [`${n} item${n === 1 ? "" : "s"} low in stock`, `${n} maal khatam hone wala`, `${n} माल ख़त्म होने वाला`],
};
export const needWord = (l: Lang, key: NeedKey, count: number, rupees: string): string => NEEDS[key](count, rupees)[at(l)];

const TYPES: Record<string, T3> = {
  income: W.in, expense: W.out, lend: W.lent, lend_repayment: W.back, borrow: ["Udhaar taken", "Udhaar liya", "उधार लिया"], borrow_repayment: ["Udhaar paid back", "Udhaar chukaya", "उधार चुकाया"],
  transfer: ["Transfer", "Transfer", "ट्रांसफ़र"], investment: ["Investment", "Nivesh", "निवेश"],
};
export const typeWord = (l: Lang, type: string): string => TYPES[type]?.[at(l)] ?? type.replace(/_/g, " ");
export const people = (l: Lang, n: number): string => (l === "en" ? `${n} ${n === 1 ? "person" : "people"}` : l === "hn" ? `${n} log` : `${n} लोग`);
export const changeWord = (l: Lang, percent: number): string => {
  const p = Math.abs(percent);
  if (l === "en") return percent === 0 ? "same as last month" : `${p}% ${percent > 0 ? "more" : "less"} than last month`;
  if (l === "hn") return percent === 0 ? "pichhle mahine jitna" : `pichhle mahine se ${p}% ${percent > 0 ? "zyada" : "kam"}`;
  return percent === 0 ? "पिछले महीने जितना" : `पिछले महीने से ${p}% ${percent > 0 ? "ज़्यादा" : "कम"}`;
};
export const remindText = (l: Lang, name: string, rupees: string, business: string): string =>
  l === "en" ? `Hello ${name}, ${rupees} is due with ${business}. Please pay when you can. Thank you.`
    : l === "hn" ? `Namaste ${name} ji, ${business} ka ${rupees} baaki hai. Ho sake to bhej dijiye. Dhanyavaad.`
      : `नमस्ते ${name} जी, ${business} का ${rupees} बाकी है। हो सके तो भेज दीजिए। धन्यवाद।`;
const DAYS = (l: Lang) => (l === "hi" ? "hi-IN" : "en-IN");
/** "Sat, 27 Dec" for a local day. */
export const dayWord = (l: Lang, day: string, long = false): string => {
  const d = new Date(`${day}T12:00:00`);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(DAYS(l), long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" });
};
export const monthWord = (l: Lang, month: string): string => new Date(`${month}-15T12:00:00`).toLocaleDateString(DAYS(l), { month: "short" });
