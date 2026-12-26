/**
 * AQVIK on the web (S109): what an entry was for. The app names a default
 * category by its kind and name ("expense-food-dining"), the same on every
 * phone, so the website can offer the usual ones and read them back with no
 * list from the server. A category a person made on the phone has an id of
 * its own; it shows as "Other" here. Pure; tested in overview.test.ts.
 */
import type { PackId } from "./profiles.ts";

export type Flow = "income" | "expense";
export const categoryId = (kind: Flow, name: string): string => `${kind}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

const HOME_OUT = ["Groceries", "Food & Dining", "Home / Rent", "Utilities / Electricity", "Utilities / Mobile recharge", "Health / Medicine", "Education / Tuition & fees", "Transport / Fuel", "Shopping / Clothing", "Financial / Loan EMI", "Other Expense"];
const HOME_IN = ["Salary", "Family", "Rental income", "Investments / Interest", "Gifts", "Other Income"];
const SHOP_OUT = ["Shop expenses / Stock purchase", "Shop expenses / Shop rent", "Shop expenses / Staff salary", "Shop expenses / Electricity", "Shop expenses / Goods transport", "Shop expenses / Packaging", "Shop expenses / Repairs", "Financial / Loan EMI", "Other Expense"];
const SHOP_IN = ["Shop / Counter sales", "Shop / UPI sales", "Business / Commission", "Other Income"];
const ROAD_OUT = ["Vehicle / Diesel & fuel", "Vehicle / Toll", "Vehicle / Driver pay", "Vehicle / Driver daily allowance", "Vehicle / Loading & unloading", "Vehicle / Repair & service", "Vehicle / Tyres", "Vehicle / EMI", "Vehicle / Insurance & road tax", "Vehicle / Permit & challan", "Other Expense"];
const WORK_IN = ["Business / Sales", "Business / Commission", "Other Income"];

const OUT: Partial<Record<PackId, readonly string[]>> = {
  transport: ROAD_OUT, driver: ROAD_OUT,
  dairy: ["Dairy / Cattle feed", "Dairy / Milk purchase", "Dairy / Vet & medicine", "Dairy / Animal purchase", "Vehicle / Diesel & fuel", "Utilities / Electricity", "Other Expense"],
  contractor: ["Construction / Material", "Construction / Labour", "Construction / Machine & tools hire", "Construction / Sub-contractor", "Construction / Site transport", "Vehicle / Diesel & fuel", "Other Expense"],
  farmer: ["Farming / Seeds & plants", "Farming / Fertiliser & manure", "Farming / Pesticide & spray", "Farming / Farm labour", "Farming / Water & diesel", "Farming / Tractor & machine hire", "Farming / Land rent", "Farming / Mandi & transport", "Other Expense"],
  rental: ["Home / Maintenance", "Home / Repairs", "Utilities / Electricity", "Utilities / Water", "Financial / Loan EMI", "Other Expense"],
  freelance: ["Work / Software", "Work / Office supplies", "Work / Business travel", "Utilities / Internet", "Other Expense"],
};
const IN: Partial<Record<PackId, readonly string[]>> = {
  transport: ["Trips / Freight", "Trips / Advance received", "Trips / Balance received", "Other Income"], driver: ["Trips / Passenger fares", "Trips / Delivery earnings", "Other Income"],
  dairy: ["Dairy / Milk sales", "Dairy / Ghee, paneer & curd", "Other Income"], contractor: ["Construction / Running bill", "Construction / Advance from client", "Other Income"],
  farmer: ["Farming / Crop sale", "Farming / Government support", "Farming / Straw & by-products", "Other Income"], rental: ["Rental income", "Other Income"],
  freelance: ["Freelance / Project", "Freelance / Consulting", "Other Income"],
  gym: WORK_IN, coaching: WORK_IN, hotel: WORK_IN, events: WORK_IN, aadhat: ["Business / Commission", "Business / Sales", "Other Income"], service: WORK_IN, maker: WORK_IN,
};
const HOME: readonly PackId[] = ["salaried", "student", "homemaker", "pensioner"];

/** The categories offered for a new entry of this kind of profile. */
export function categoriesFor(packId: PackId, kind: Flow): readonly string[] {
  if (HOME.includes(packId)) return kind === "income" ? HOME_IN : HOME_OUT;
  return kind === "income" ? IN[packId] ?? SHOP_IN : OUT[packId] ?? SHOP_OUT;
}

/** Hindi for the names above; the last part of "Vehicle / Toll" is what is said. */
const HINDI: Record<string, string> = {
  Groceries: "राशन", "Food & Dining": "खाना-पीना", Rent: "किराया", Electricity: "बिजली", "Mobile recharge": "मोबाइल रिचार्ज", Medicine: "दवाई", "Tuition & fees": "फ़ीस और ट्यूशन", Fuel: "पेट्रोल", Clothing: "कपड़े", "Loan EMI": "लोन की किस्त", "Other Expense": "और खर्च",
  Salary: "तनख्वाह", Family: "परिवार से", "Rental income": "किराया आया", Interest: "ब्याज", Gifts: "उपहार", "Other Income": "और आमदनी",
  "Stock purchase": "माल ख़रीदा", "Shop rent": "दुकान का किराया", "Staff salary": "स्टाफ़ की तनख्वाह", "Goods transport": "माल का भाड़ा", Packaging: "पैकिंग", Repairs: "मरम्मत", "Counter sales": "नकद बिक्री", "UPI sales": "यूपीआई बिक्री", Commission: "कमीशन",
  "Diesel & fuel": "डीज़ल", Toll: "टोल", "Driver pay": "ड्राइवर की तनख्वाह", "Driver daily allowance": "ड्राइवर भत्ता", "Loading & unloading": "लोडिंग", "Repair & service": "मरम्मत और सर्विस", Tyres: "टायर", EMI: "किस्त", "Insurance & road tax": "बीमा और रोड टैक्स", "Permit & challan": "परमिट और चालान",
  Sales: "बिक्री", "Cattle feed": "चारा", "Milk purchase": "दूध ख़रीदा", "Vet & medicine": "पशु की दवाई", "Animal purchase": "पशु ख़रीदा", Material: "सामान", Labour: "मज़दूरी", "Machine & tools hire": "मशीन का किराया", "Sub-contractor": "छोटा ठेकेदार", "Site transport": "साइट का भाड़ा",
  "Seeds & plants": "बीज", "Fertiliser & manure": "खाद", "Pesticide & spray": "कीटनाशक", "Farm labour": "मज़दूरी", "Water & diesel": "पानी और डीज़ल", "Tractor & machine hire": "ट्रैक्टर का किराया", "Land rent": "ज़मीन का किराया", "Mandi & transport": "मंडी का भाड़ा",
  Maintenance: "रखरखाव", Water: "पानी", Software: "सॉफ़्टवेयर", "Office supplies": "ऑफ़िस का सामान", "Business travel": "काम का सफ़र", Internet: "इंटरनेट",
  Freight: "भाड़ा", "Advance received": "एडवांस मिला", "Balance received": "बाकी मिला", "Passenger fares": "सवारी", "Delivery earnings": "डिलीवरी", "Milk sales": "दूध की बिक्री", "Ghee, paneer & curd": "घी, पनीर, दही", "Running bill": "रनिंग बिल", "Advance from client": "क्लाइंट का एडवांस",
  "Crop sale": "फ़सल की बिक्री", "Government support": "सरकारी मदद", "Straw & by-products": "भूसा", Project: "प्रोजेक्ट", Consulting: "सलाह",
};
const leaf = (name: string) => name.split(" / ").pop() ?? name;
export const categoryLabel = (name: string, hindi: boolean): string => (hindi ? HINDI[leaf(name)] ?? leaf(name) : leaf(name));
/** Every name above, for the test that each one can be said in Hindi. */
export const ALL_NAMES: readonly string[] = [...new Set([...HOME_OUT, ...HOME_IN, ...SHOP_OUT, ...SHOP_IN, ...WORK_IN, ...Object.values(OUT).flat(), ...Object.values(IN).flat()])];
const BY_ID = new Map(ALL_NAMES.map((n) => [n, n] as const).flatMap(([n]) => [[categoryId("expense", n), n], [categoryId("income", n), n]] as Array<[string, string]>));

/** The name behind an id: a known one, else the id read as words, else null (one the person made). */
export function categoryName(id: string | null | undefined): string | null {
  if (!id) return null;
  const known = BY_ID.get(id);
  if (known) return known;
  const m = /^(?:expense|income)-([a-z0-9-]+)$/.exec(id);
  return m?.[1] ? m[1].replace(/-+$/, "").replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()) : null;
}
