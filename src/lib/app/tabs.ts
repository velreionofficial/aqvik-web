/**
 * AQVIK on the web (S51): which tabs each kind of profile sees. A salaried
 * person or a student sees their money, a report and calculators; a
 * freelancer adds client work and business details; a transport owner or
 * shop keeps trips, bills and vehicles. Pure; tested in tabs.test.ts.
 */
import type { PackId } from "./profiles.ts";

export const ALL_TABS = ["Overview", "Client work", "Job cards", "Milk", "Sites", "Entries", "Customers", "Trips", "Bills", "Vehicles", "Purchases", "Attendance", "Report", "Calculators", "Business"] as const;
export type Tab = (typeof ALL_TABS)[number];

export function tabsFor(packId: PackId): Tab[] {
  if (packId === "salaried" || packId === "student") return ["Overview", "Entries", "Customers", "Report", "Calculators"];
  if (packId === "freelance") return ["Overview", "Client work", "Entries", "Customers", "Report", "Calculators", "Business"];
  // S61: service and workshop businesses work in job cards; shops and workshops see their purchases; every business marks staff attendance.
  if (packId === "service") return ["Overview", "Job cards", "Entries", "Customers", "Attendance", "Report", "Calculators", "Business"];
  if (packId === "maker") return ["Overview", "Job cards", "Entries", "Customers", "Purchases", "Attendance", "Report", "Calculators", "Business"];
  // S75: a dairy keeps its milk register.
  if (packId === "dairy") return ["Overview", "Milk", "Entries", "Customers", "Attendance", "Report", "Calculators", "Business"];
  // S76/S79: a contractor's sites (money and hazri), material and labour.
  if (packId === "contractor") return ["Overview", "Sites", "Entries", "Customers", "Purchases", "Attendance", "Report", "Calculators", "Business"];
  // S77: counter shops keep bills, purchases and staff; a mobile shop also repairs on job cards.
  if (packId === "mobile") return ["Overview", "Job cards", "Entries", "Customers", "Bills", "Purchases", "Attendance", "Report", "Calculators", "Business"];
  if (packId === "medical" || packId === "garment" || packId === "dhaba" || packId === "wholesale" || packId === "hardware") return ["Overview", "Entries", "Customers", "Bills", "Purchases", "Attendance", "Report", "Calculators", "Business"];
  if (packId === "transport") return ["Overview", "Entries", "Customers", "Trips", "Bills", "Vehicles", "Attendance", "Report", "Calculators", "Business"];
  return ["Overview", "Entries", "Customers", "Trips", "Bills", "Vehicles", "Purchases", "Attendance", "Report", "Calculators", "Business"];
}

/** The aqvik.com calculators that fit each kind of profile, most useful first. */
export function calculatorsFor(packId: PackId): Array<{ slug: string; label: string }> {
  const t = (slug: string, label: string) => ({ slug, label });
  if (packId === "salaried") return [t("income-tax-calculator", "Income tax (new vs old)"), t("hra-calculator", "HRA exemption"), t("sip-calculator", "SIP"), t("emi-calculator", "EMI"), t("loan-prepayment-calculator", "Loan prepayment"), t("rent-receipt", "Rent receipt"), t("gratuity-calculator", "Gratuity"), t("ppf-calculator", "PPF")];
  if (packId === "student") return [t("goal-planner", "Goal planner"), t("sip-calculator", "SIP"), t("emi-calculator", "EMI (education loan)"), t("byaj-calculator", "Byaj (interest)"), t("rd-calculator", "Recurring deposit")];
  if (packId === "freelance") return [t("income-tax-calculator", "Income tax (new vs old)"), t("gst-invoice-generator", "GST invoice"), t("quotation-maker", "Quotation"), t("gst-calculator", "GST"), t("sip-calculator", "SIP"), t("goal-planner", "Goal planner")];
  return [t("gst-invoice-generator", "GST invoice"), t("bill-maker", "Bill"), t("gst-calculator", "GST"), t("byaj-calculator", "Byaj (interest)"), t("emi-calculator", "EMI"), t("income-tax-calculator", "Income tax")];
}
