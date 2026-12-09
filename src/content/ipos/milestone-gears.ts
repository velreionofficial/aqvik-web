import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the RHP, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 9 Dec 2026 against the RED HERRING PROSPECTUS dated 1 Dec 2026 (company website,
 * printed page numbers):
 *   - Cover: face value ₹2; fresh issue ₹8,000.00 million; offer for sale ₹1,750.00 million by
 *     Ashok Kumar Tandon (709.00), Aman Tandon (417.00), Amit Tandon, Aradhna Tandon and Gagandeep
 *     Kaur Chawla (208.00 each); QIB not more than 50%, NIB not less than 15%, retail not less than
 *     35%; anchor 7 Dec, bid/offer 8–10 Dec 2026; BRLMs JM Financial, Axis Capital, Motilal Oswal;
 *     registrar KFin. "The Offer" p. 82.
 *   - Contents: Risk Factors pp. 25–80 (Section III starts p. 81); Objects p. 120; Offer Structure
 *     p. 472; Summary Financial Information p. 83; Restated Financial Information p. 326
 *   - Financials (₹ million): pp. 84–85. Net worth is the "Total equity" line (p. 84); borrowings are
 *     current + non-current, which match the table in risk factor p. 54. The RHP says the company has
 *     no subsidiaries (p. 58), so the figures are standalone.
 *   - Risk factors: the first five internal risk factors, pp. 26–34
 *   - Objects: p. 52 (up to ₹3,179.13 million for the Mohal Bated greenfield project); the amount for
 *     repaying borrowings is in "Objects of the Offer" from p. 120, which could not be read from here
 * Price band ₹211–222 and bid lot 67 are from the price band advertisement as quoted by the secondary
 * source below. Share counts are the offer amounts ÷ ₹222, rounded down per part (fresh 3,60,36,036
 * + OFS 78,82,882); AQVIK's arithmetic, not an RHP figure. Listing date is tentative.
 */
export const milestoneGears: Ipo = {
  slug: "milestone-gears",
  company: "Milestone Gears Ltd.",
  about: "Makes gears and transmission parts such as bull gears, transmission gears and shafts, rear axles and internal ring gears, mainly for tractors and other off-highway and industrial machines.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 2_00,
  priceBand: { low: 211_00, high: 222_00 },
  lotSize: 67,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 4_39_18_918,
    totalAmount: mn(9_750),
    freshAmount: mn(8_000),
    offerForSaleAmount: mn(1_750),
  },
  reservations: [
    { category: "Qualified institutional buyers (QIB)", share: "Not more than 50% of the offer" },
    { category: "Non-institutional investors (NII / HNI)", share: "Not less than 15% of the offer" },
    { category: "Retail individual investors", share: "Not less than 35% of the offer" },
  ],
  specialQuotas: [
    "Offer for sale of up to ₹175 crore by the promoter family: Ashok Kumar Tandon (₹70.90 crore), Aman Tandon (₹41.70 crore), and Amit Tandon, Aradhna Tandon and Gagandeep Kaur Chawla (₹20.80 crore each) (RHP cover)",
    "Anchor investors bid on 7 Dec 2026. Category details, including any employee portion, are in \"Offer Structure\", RHP p. 472",
  ],
  timeline: {
    open: "2026-12-08",
    close: "2026-12-10",
    listing: "2026-12-15",
  },
  registrar: { name: "KFin Technologies Ltd.", allotmentStatusUrl: "https://ipostatus.kfintech.com/" },
  leadManagers: ["JM Financial Ltd.", "Axis Capital Ltd.", "Motilal Oswal Investment Advisors Ltd."],
  objects: [
    "Up to ₹317.91 crore (₹3,179.13 million) for a new greenfield plant at Mohal Bated, Himachal Pradesh (RHP p. 52)",
    "Repaying or prepaying certain borrowings, and general corporate purposes (capped at 25% of the gross proceeds): amounts in \"Objects of the Offer\", RHP p. 120",
    "The ₹175 crore offer for sale goes to the selling shareholders, not to the company",
  ],
  financials: {
    basis: "restated standalone",
    rhpUnit: "₹ million",
    rhpPages: "84–85",
    periods: [
      { label: "FY 2024", endsOn: "2024-03-31", months: 12, revenue: mn(5_333.24), profitAfterTax: mn(67.20), netWorth: mn(1_040.98), totalBorrowings: mn(3_152.45), totalAssets: mn(5_216.07) },
      { label: "FY 2025", endsOn: "2025-03-31", months: 12, revenue: mn(5_301.69), profitAfterTax: mn(220.64), netWorth: mn(1_262.64), totalBorrowings: mn(3_727.57), totalAssets: mn(6_176.71) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(7_281.02), profitAfterTax: mn(335.07), netWorth: mn(1_602.05), totalBorrowings: mn(4_417.98), totalAssets: mn(7_878.66) },
      { label: "Q1 FY 2027", endsOn: "2026-06-30", months: 3, revenue: mn(2_291.18), profitAfterTax: mn(166.04), netWorth: mn(1_768.35), totalBorrowings: mn(4_736.77), totalAssets: mn(8_217.78) },
    ],
  },
  riskFactors: {
    section: { fromPage: 25, toPage: 80 },
    items: [
      { rhpPage: 26, text: "Customers: its top 10 customers brought in 91.48% of product sales in the three months to 30 June 2026 (96.42% in FY 2024); losing any of them would hurt results." },
      { rhpPage: 29, text: "Products: bull gears, transmission gears and shafts, rear axles and internal ring gears made up 82.12% of product sales in FY 2026; weaker demand for them would hurt results." },
      { rhpPage: 30, text: "Suppliers: it has no long-term supply contracts, and its top three suppliers made up 78.07% of purchases in FY 2026." },
      { rhpPage: 33, text: "Raw materials: alloy steel is its main raw material, and raw material costs were 47.53% of total expenses in FY 2026; price changes or shortages could hurt margins." },
      { rhpPage: 34, text: "Tractors: tractor parts were 74.20% of product sales in FY 2026, so a slowdown or seasonal dip in the tractor market would hurt results." },
    ],
  },
  documents: {
    rhp: "https://milestonegroup.co.in/wp-content/uploads/2026/12/Aradhna-RHP-Filing-Version-Signed.pdf",
  },
  sources: [
    { label: "Red herring prospectus dated 1 Dec 2026 (Milestone Gears website)", url: "https://milestonegroup.co.in/wp-content/uploads/2026/12/Aradhna-RHP-Filing-Version-Signed.pdf", kind: "official" },
    { label: "Price band ₹211–222 and bid lot of 67 shares, quoting the price band advertisement (Fintech BizNews)", url: "https://www.fintechbiznews.com/exchanges-ipos-nfos/milestone-gears-ipo-to-open-on-dec-8", kind: "secondary" },
    { label: "Listing date 15 Dec 2026 (Zerodha IPO page)", url: "https://zerodha.com/ipo/448825/milestone-gears-limited/", kind: "secondary" },
  ],
  verifiedOn: "2026-12-09",
  published: true,
};
