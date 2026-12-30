/**
 * AQVIK on the web (S109): what an entry was for. The app names a default
 * category by its kind and name ("expense-food-dining"), the same on every
 * phone, so the website can offer the usual ones and read them back with no
 * list from the server. A category a person made on the phone has an id of
 * its own; it shows as "Other" here. Pure; tested in overview.test.ts.
 */
import { APP_EXPENSE, APP_HINDI, APP_HINGLISH, APP_INCOME } from "./appCategories.ts";
import type { PackId } from "./profiles.ts";

export type Flow = "income" | "expense";
export const categoryId = (kind: Flow, name: string): string => `${kind}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

/** Kinds of spending and earning that belong to a trade; everything else on the app's list is offered at home. */
const TRADE = new Set(["Shop expenses", "Vehicle", "Dairy", "Cattle feed", "Construction", "Farming", "Shop", "Trips", "Business"]);
const rootOf = (name: string) => name.split(" / ")[0] ?? name;
const HOME_OUT = APP_EXPENSE.filter((n) => !TRADE.has(rootOf(n)));
const HOME_IN = APP_INCOME.filter((n) => !TRADE.has(rootOf(n)));
const SHOP_OUT = ["Shop expenses / Stock purchase", "Shop expenses / Shop rent", "Shop expenses / Staff salary", "Shop expenses / Electricity", "Shop expenses / Goods transport", "Shop expenses / Packaging", "Shop expenses / Repairs", "Financial / Loan EMI", "Other Expense"];
const SHOP_IN = ["Shop / Counter sales", "Shop / UPI sales", "Business / Commission", "Other Income"];
const ROAD_OUT = ["Vehicle / Diesel & fuel", "Shop expenses / Stock purchase", "Vehicle / Toll", "Vehicle / Driver pay", "Vehicle / Driver daily allowance", "Vehicle / Loading & unloading", "Vehicle / Weighbridge - dharam kanta", "Vehicle / Repair & service", "Vehicle / Tyres", "Vehicle / EMI", "Vehicle / Insurance & road tax", "Vehicle / Permit & challan", "Vehicle / Truck hire", "Other Expense"];
const WORK_IN = ["Business / Sales", "Business / Commission", "Other Income"];

const OUT: Partial<Record<PackId, readonly string[]>> = {
  transport: ROAD_OUT, driver: ROAD_OUT,
  dairy: [...APP_EXPENSE.filter((n) => n.startsWith("Cattle feed / ")), "Dairy / Cattle feed", "Dairy / Milk purchase", "Dairy / Vet & medicine", "Dairy / Animal purchase", "Vehicle / Diesel & fuel", "Utilities / Electricity", "Other Expense"],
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
  "Diesel & fuel": "डीज़ल", Toll: "टोल", "Driver pay": "ड्राइवर की तनख्वाह", "Driver daily allowance": "ड्राइवर भत्ता", "Loading & unloading": "लोडिंग", "Weighbridge - dharam kanta": "धर्मकाँटा", "Repair & service": "मरम्मत और सर्विस", Tyres: "टायर", EMI: "किस्त", "Insurance & road tax": "बीमा और रोड टैक्स", "Permit & challan": "परमिट और चालान",
  Sales: "बिक्री", "Cattle feed": "चारा", "Milk purchase": "दूध ख़रीदा", "Vet & medicine": "पशु की दवाई", "Animal purchase": "पशु ख़रीदा", Material: "सामान", Labour: "मज़दूरी", "Machine & tools hire": "मशीन का किराया", "Sub-contractor": "छोटा ठेकेदार", "Site transport": "साइट का भाड़ा",
  "Seeds & plants": "बीज", "Fertiliser & manure": "खाद", "Pesticide & spray": "कीटनाशक", "Farm labour": "मज़दूरी", "Water & diesel": "पानी और डीज़ल", "Tractor & machine hire": "ट्रैक्टर का किराया", "Land rent": "ज़मीन का किराया", "Mandi & transport": "मंडी का भाड़ा",
  Maintenance: "रखरखाव", Water: "पानी", Software: "सॉफ़्टवेयर", "Office supplies": "ऑफ़िस का सामान", "Business travel": "काम का सफ़र", Internet: "इंटरनेट",
  Freight: "भाड़ा", "Advance received": "एडवांस मिला", "Balance received": "बाकी मिला", "Passenger fares": "सवारी", "Delivery earnings": "डिलीवरी", "Milk sales": "दूध की बिक्री", "Ghee, paneer & curd": "घी, पनीर, दही", "Running bill": "रनिंग बिल", "Advance from client": "क्लाइंट का एडवांस",
  "Crop sale": "फ़सल की बिक्री", "Government support": "सरकारी मदद", "Straw & by-products": "भूसा", Project: "प्रोजेक्ट", Consulting: "सलाह",
};
/** What the app's short names are called where they read oddly alone. */
const PLAIN: Record<string, string> = { "Stock purchase": "Material / stock bought" };
const leaf = (name: string) => name.split(" / ").pop() ?? name;
export const categoryLabel = (name: string, lang: "en" | "hn" | "hi"): string => {
  const own = leaf(name);
  return lang === "hi" ? HINDI[own] ?? APP_HINDI[own] ?? own : lang === "hn" ? APP_HINGLISH[own] ?? own : PLAIN[own] ?? own;
};
/** Every name above, for the test that each one can be said in Hindi. */
export const ALL_NAMES: readonly string[] = [...new Set([...HOME_OUT, ...HOME_IN, ...SHOP_OUT, ...SHOP_IN, ...WORK_IN, ...Object.values(OUT).flat(), ...Object.values(IN).flat(), ...APP_EXPENSE, ...APP_INCOME])];
const BY_ID = new Map(ALL_NAMES.map((n) => [n, n] as const).flatMap(([n]) => [[categoryId("expense", n), n], [categoryId("income", n), n]] as Array<[string, string]>));

/** S113: the categories the person made, on the phone or here. Read once with everything else; an id then has its name on every page. */
export interface OwnCategory { id: string; name: string; kind: Flow }
let own: OwnCategory[] = [];
export function learnCategories(rows: unknown): void {
  own = (Array.isArray(rows) ? (rows as Array<Record<string, unknown> | null>) : []).filter((r): r is Record<string, unknown> => Boolean(r) && typeof r?.id === "string" && typeof r.name === "string" && (r.kind === "income" || r.kind === "expense") && r.isActive !== false)
    .map((r) => ({ id: String(r.id), name: String(r.name), kind: r.kind as Flow }));
  for (const c of own) BY_ID.set(c.id, c.name);
}
export const addOwnCategory = (c: OwnCategory): void => { own = [...own.filter((x) => x.id !== c.id), c]; BY_ID.set(c.id, c.name); };

export interface CategoryGroup { name: string; items: Array<{ id: string; name: string }> }
/**
 * What the form offers. A trade's list is short and comes as it is, with the person's own beside it; at home the
 * app's whole list comes in its groups. A category made with no group is offered in both.
 */
export function categoryGroups(packId: PackId, kind: Flow): CategoryGroup[] {
  const home = HOME.includes(packId); const names = categoriesFor(packId, kind).filter((n) => !n.startsWith("Other "));
  const roots = new Set(names.map(rootOf)); const known = new Set(names.map((n) => categoryId(kind, n)));
  const mine = own.filter((c) => c.kind === kind && !known.has(c.id) && !names.some((n) => n.toLowerCase() === c.name.toLowerCase()) && !ALL_NAMES.includes(c.name) && (c.name.includes(" / ") ? (home ? !TRADE.has(rootOf(c.name)) : roots.has(rootOf(c.name))) : true)).map((c) => ({ id: c.id, name: c.name }));
  const items = names.map((n) => ({ id: categoryId(kind, n), name: n }));
  const groups = home ? [...new Set(names.map(rootOf))].map((g) => ({ name: g, items: items.filter((x) => rootOf(x.name) === g) })) : [{ name: "", items }];
  return mine.length > 0 ? [{ name: "own", items: mine }, ...groups] : groups;
}

/** A name typed by the person, as the app's createCategory keeps it: under the trade's own group, or by itself at home. Null when it cannot be one. */
export function newCategory(typed: string, packId: PackId, kind: Flow, random: string): { id: string; name: string; existing: boolean } | null {
  const clean = typed.replace(/\s+/g, " ").trim();
  if (clean.length === 0 || clean.length > 30 || clean.includes("/")) return null;
  const home = HOME.includes(packId); const root = home ? "" : rootOf(categoriesFor(packId, kind)[0] ?? "");
  const same = categoryGroups(packId, kind).flatMap((g) => g.items).find((x) => leaf(x.name).toLowerCase() === clean.toLowerCase());
  if (same) return { ...same, existing: true };
  const name = root ? `${root} / ${clean}` : clean;
  return { id: `${kind}-u-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "category"}-${random}`, name, existing: false };
}

/** The name behind an id: a known one, else the id read as words, else null (one the person made). */
export function categoryName(id: string | null | undefined): string | null {
  if (!id) return null;
  const known = BY_ID.get(id);
  if (known) return known;
  const m = /^(?:expense|income)-([a-z0-9-]+)$/.exec(id);
  return m?.[1] ? m[1].replace(/-+$/, "").replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()) : null;
}
