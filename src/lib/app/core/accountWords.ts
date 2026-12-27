/** The words on a customer's hisaab (S115), in the three languages of the app. */
import type { AccountWords } from "./account.ts";

const EN: AccountWords = {
    statement: "STATEMENT OF ACCOUNT", supplyBill: "SUPPLY BILL", billNo: "Bill no", date: "Date", customer: "Customer", period: "Period", to: "to", asOn: "as on",
    previous: "Previous balance", previousAdvance: "Previous advance", supply: "Supply", thisBill: "This bill", other: "Other charges", total: "Total", received: "Payments and advance received", due: "Balance due", advance: "Advance with us", clear: "Account clear",
    supplyHead: "Supply details", paymentsHead: "Payments and advance received", otherHead: "Other charges", cashHead: "Paid in cash on the spot", cashNote: "This was paid at once, so it is not part of the balance.", noPayment: "No payment received in this period.", noSupply: "No supply in this period.",
    ref: "Bill / trip", truck: "Truck", rst: "RST", challan: "Challan", place: "Place", material: "Material", gross: "Gross", tare: "Tare", qty: "Qty", rate: "Rate", amount: "Amount", mode: "Received in", details: "Details",
    hire: "Vehicle hire", given: "Udhaar given", less: "Adjusted", bank: "Pay to", notes: "Notes", note: "Please check and tell us about any difference within 7 days. This is not a tax invoice.", forName: "For", sign: "Authorised signatory", print: "Print / Save as PDF",
};
const HN: AccountWords = {
    ...EN, statement: "CUSTOMER KA HISAAB", period: "Kab se kab tak", to: "se", asOn: "tareekh", previous: "Pehle ka baaki", previousAdvance: "Pehle ka advance", supply: "Supply", other: "Aur kharche", total: "Kul", received: "Paisa aur advance mila", due: "Ab baaki", advance: "Advance jama hai", clear: "Hisaab saaf",
    supplyHead: "Supply ka hisaab", paymentsHead: "Paisa aur advance mila", otherHead: "Aur kharche", cashHead: "Usi waqt cash mila", cashNote: "Ye paisa usi waqt mil gaya tha, isliye baaki mein nahi judta.", noPayment: "Is beech koi paisa nahi mila.", noSupply: "Is beech koi supply nahi.",
    date: "Tareekh", place: "Jagah", material: "Maal", qty: "Kitna", amount: "Rakam", mode: "Kahan aaya", details: "Jaankari", hire: "Gaadi ka kiraya", given: "Udhaar diya", less: "Kam kiya", bank: "Paisa yahan bhejein", note: "Kripya hisaab mila lein. Koi farak ho to 7 din mein batayein. Ye tax invoice nahi hai.",
};
const HI: AccountWords = {
    ...EN, statement: "ग्राहक का हिसाब", customer: "ग्राहक", period: "अवधि", to: "से", asOn: "तारीख", previous: "पहले का बाकी", previousAdvance: "पहले का एडवांस", supply: "सप्लाई", other: "अन्य ख़र्च", total: "कुल", received: "पैसा और एडवांस मिला", due: "अब बाकी", advance: "एडवांस जमा है", clear: "हिसाब साफ़",
    supplyHead: "सप्लाई का हिसाब", paymentsHead: "पैसा और एडवांस मिला", otherHead: "अन्य ख़र्च", cashHead: "उसी समय नकद मिला", cashNote: "यह पैसा उसी समय मिल गया था, इसलिए बाकी में नहीं जुड़ता।", noPayment: "इस बीच कोई पैसा नहीं मिला।", noSupply: "इस बीच कोई सप्लाई नहीं।",
    date: "तारीख", ref: "बिल / ट्रिप", truck: "गाड़ी", challan: "चालान", place: "जगह", material: "माल", qty: "मात्रा", rate: "रेट", amount: "रकम", mode: "कहाँ आया", details: "जानकारी", hire: "गाड़ी का किराया", given: "उधार दिया", less: "कम किया", bank: "पैसा यहाँ भेजें", notes: "नोट", note: "कृपया हिसाब मिला लें। कोई फ़र्क हो तो 7 दिन में बताएँ। यह टैक्स इनवॉइस नहीं है।", forName: "", sign: "हस्ताक्षर", print: "प्रिंट / PDF",
};
export const ACCOUNT_WORDS = { en: EN, hn: HN, hi: HI };
