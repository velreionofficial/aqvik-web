/**
 * AQVIK on the web (S51): which tabs each kind of profile sees. A salaried
 * person or a student sees their money, a report and calculators; a
 * freelancer adds client work and business details; a transport owner or
 * shop keeps trips, bills and vehicles. Pure; tested in tabs.test.ts.
 */
import type { PackId } from "./profiles.ts";

export const ALL_TABS = ["Overview", "Counter", "Client work", "Job cards", "Milk", "Herd", "Fees", "Crops", "Bookings", "Pattis", "Sites", "Entries", "Customers", "Accounts", "Trips", "Bills", "Vehicles", "Purchases", "Stock", "Godowns", "Attendance", "Report", "Calculators", "Business"] as const;
export type Tab = (typeof ALL_TABS)[number];

/** S111: accounts have a page in every profile, and wherever purchases are kept there is stock to see. */
export function tabsFor(packId: PackId): Tab[] {
  return ownTabs(packId).flatMap((t): Tab[] => (t === "Report" ? ["Accounts", "Report"] : t === "Purchases" ? ["Purchases", "Stock"] : [t]));
}
function ownTabs(packId: PackId): Tab[] {
  if (packId === "salaried" || packId === "student" || packId === "homemaker" || packId === "pensioner") return ["Overview", "Entries", "Customers", "Report", "Calculators"];
  if (packId === "freelance") return ["Overview", "Client work", "Entries", "Customers", "Report", "Calculators", "Business"];
  // S61: service and workshop businesses work in job cards; shops and workshops see their purchases; every business marks staff attendance.
  if (packId === "service") return ["Overview", "Job cards", "Entries", "Customers", "Attendance", "Report", "Calculators", "Business"];
  if (packId === "maker") return ["Overview", "Job cards", "Entries", "Customers", "Purchases", "Attendance", "Report", "Calculators", "Business"];
  // S75: a dairy keeps its milk register.
  if (packId === "dairy") return ["Overview", "Milk", "Herd", "Entries", "Customers", "Attendance", "Report", "Calculators", "Business"];
  // S85: a gym, a coaching class or a landlord collects the same money every month.
  if (packId === "gym" || packId === "coaching" || packId === "rental") return ["Overview", "Fees", "Entries", "Customers", "Attendance", "Report", "Calculators", "Business"];
  // S89: a hotel or a tent house lives by its bookings.
  if (packId === "hotel" || packId === "events") return ["Overview", "Bookings", "Entries", "Customers", "Attendance", "Report", "Calculators", "Business"];
  // S95: a commission agent sees his sale pattis; a jeweller is a counter shop without trips or vehicles.
  if (packId === "aadhat") return ["Overview", "Pattis", "Entries", "Customers", "Attendance", "Report", "Calculators", "Business"];
  if (packId === "jeweller") return ["Overview", "Entries", "Customers", "Purchases", "Attendance", "Report", "Calculators", "Business"];
  // S87: a driver's money is his entries, his vehicle and the month's report.
  if (packId === "driver") return ["Overview", "Entries", "Customers", "Vehicles", "Report", "Calculators"];
  // S86: a farmer sees each crop's cost, sale and profit.
  if (packId === "farmer") return ["Overview", "Crops", "Entries", "Customers", "Report", "Calculators"];
  // S76/S79: a contractor's sites (money and hazri), material and labour.
  if (packId === "contractor") return ["Overview", "Sites", "Entries", "Customers", "Purchases", "Attendance", "Report", "Calculators", "Business"];
  // S77: counter shops keep bills, purchases and staff; a mobile shop also repairs on job cards.
  if (packId === "mobile") return ["Overview", "Job cards", "Entries", "Customers", "Bills", "Purchases", "Attendance", "Report", "Calculators", "Business"];
  if (packId === "medical" || packId === "garment" || packId === "dhaba" || packId === "wholesale" || packId === "hardware") return ["Overview", "Entries", "Customers", "Bills", "Purchases", "Attendance", "Report", "Calculators", "Business"];
  // S102: a cart or stall: no bills, vehicles or stock pages to walk past.
  if (packId === "thela") return ["Overview", "Entries", "Customers", "Report", "Calculators", "Business"];
  // S152: a kirana sells at a counter; it has no trucks. (Trips, vehicles and supply bills it once wrote stay in sight: withOwn.)
  if (packId === "kirana") return ["Overview", "Counter", "Entries", "Customers", "Purchases", "Attendance", "Report", "Calculators", "Business"];
  if (packId === "transport") return ["Overview", "Entries", "Customers", "Trips", "Bills", "Vehicles", "Attendance", "Report", "Calculators", "Business"];
  return ["Overview", "Entries", "Customers", "Trips", "Bills", "Vehicles", "Purchases", "Attendance", "Report", "Calculators", "Business"];
}

/** S152: pages a kirana no longer starts with, shown when it has records there: nothing it wrote may go out of sight. */
export function withOwn(tabs: readonly Tab[], packId: PackId, has: Readonly<Partial<Record<Tab, boolean>>>): Tab[] {
  if (packId !== "kirana") return [...tabs];
  const more = (["Trips", "Bills", "Vehicles"] as const).filter((t) => has[t] && !tabs.includes(t)); const at = tabs.indexOf("Customers") + 1;
  return [...tabs.slice(0, at), ...more, ...tabs.slice(at)];
}

/**
 * S96: a business that keeps stock in a godown sees where it lies. The tab
 * is added only when the owner has made a godown in the app, so nobody else
 * gets an empty page. It sits with the stock: after Purchases, else before
 * Attendance, else before Report.
 */
export function withGodowns(tabs: readonly Tab[], hasGodowns: boolean): Tab[] {
  if (!hasGodowns || tabs.includes("Godowns") || !tabs.includes("Business")) return [...tabs];
  const after = Math.max(tabs.indexOf("Purchases"), tabs.indexOf("Stock"));
  const at = after >= 0 ? after + 1 : tabs.includes("Attendance") ? tabs.indexOf("Attendance") : tabs.indexOf("Report");
  return at < 0 ? [...tabs, "Godowns"] : [...tabs.slice(0, at), "Godowns", ...tabs.slice(at)];
}

/** The aqvik.com calculators that fit each kind of profile, most useful first. */
export function calculatorsFor(packId: PackId): Array<{ slug: string; label: string }> {
  const t = (slug: string, label: string) => ({ slug, label });
  if (packId === "salaried") return [t("income-tax-calculator", "Income tax (new vs old)"), t("hra-calculator", "HRA exemption"), t("sip-calculator", "SIP"), t("emi-calculator", "EMI"), t("loan-prepayment-calculator", "Loan prepayment"), t("rent-receipt", "Rent receipt"), t("gratuity-calculator", "Gratuity"), t("ppf-calculator", "PPF")];
  if (packId === "homemaker") return [t("goal-planner", "Goal planner"), t("sip-calculator", "SIP"), t("rd-calculator", "Recurring deposit"), t("emi-calculator", "EMI"), t("byaj-calculator", "Byaj (interest)")];
  if (packId === "pensioner") return [t("income-tax-calculator", "Income tax (new vs old)"), t("fd-calculator", "Fixed deposit"), t("byaj-calculator", "Byaj (interest)"), t("swp-calculator", "SWP (monthly income)"), t("emi-calculator", "EMI")];
  if (packId === "student") return [t("goal-planner", "Goal planner"), t("sip-calculator", "SIP"), t("emi-calculator", "EMI (education loan)"), t("byaj-calculator", "Byaj (interest)"), t("rd-calculator", "Recurring deposit")];
  if (packId === "freelance") return [t("income-tax-calculator", "Income tax (new vs old)"), t("gst-invoice-generator", "GST invoice"), t("quotation-maker", "Quotation"), t("gst-calculator", "GST"), t("sip-calculator", "SIP"), t("goal-planner", "Goal planner")];
  return [t("gst-invoice-generator", "GST invoice"), t("bill-maker", "Bill"), t("gst-calculator", "GST"), t("byaj-calculator", "Byaj (interest)"), t("emi-calculator", "EMI"), t("income-tax-calculator", "Income tax")];
}
