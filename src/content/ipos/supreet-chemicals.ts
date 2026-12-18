import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the RHP, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 18 Dec 2026 against the RED HERRING PROSPECTUS dated 15 Dec 2026 on the company's website
 * (official):
 *   - Face value ₹2; fresh issue of up to ₹4,000.00 million, no offer for sale. A pre-IPO placement
 *     of ₹990.00 million at ₹142.00 per share was made and the fresh issue reduced by that amount.
 *   - Regulation 6(1): QIB not more than 50%, NII not less than 15%, retail not less than 35%
 *   - Anchor 21 Dec, bid/issue 22–24 Dec 2026; BRLM IIFL Capital Services; registrar MUFG Intime
 *   - Objects (₹ million, RHP p. 93): 2,725.00 for Manufacturing Facility 4 (greenfield project in
 *     Vapi), 650.00 to repay/prepay borrowings, GCP [●] capped at 25% of gross proceeds
 *   - Restated financial information (₹ million, RHP pp. 61–62). The RHP's definitions refer to the
 *     company on a standalone basis. The balance sheet has no total borrowings line, so total
 *     borrowings = current + non-current borrowings (lease liabilities excluded); FY 2024 and FY 2025
 *     match the totals market sites print from the DRHP (₹80.89 crore, ₹200.70 crore).
 *   - Risk factors: the first five as the RHP lists them (pp. 20–23); section begins RHP p. 18.
 *     "Issue Structure" is RHP p. 370.
 * Price band ₹134–142 from the company's announcement as reported (CNBC-TV18); lot of 105 shares from
 * market sites. Shares at the upper band: ₹400 crore ÷ ₹142 = 2,81,69,014.
 * Dates after closing are tentative (25 Dec is a market holiday).
 */
export const supreetChemicals: Ipo = {
  slug: "supreet-chemicals",
  company: "Supreet Chemicals Ltd.",
  about: "Makes specialty chemical intermediates used in textiles, pharmaceuticals, performance chemicals, personal care and agro-chemicals, from three plants in Vapi, Gujarat.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 2_00,
  priceBand: { low: 134_00, high: 142_00 },
  lotSize: 105,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 2_81_69_014,
    totalAmount: mn(4_000),
    freshAmount: mn(4_000),
    offerForSaleAmount: 0,
  },
  reservations: [
    { category: "Qualified institutional buyers (QIB)", share: "Not more than 50% of the net issue" },
    { category: "Non-institutional investors (NII / HNI)", share: "Not less than 15% of the net issue" },
    { category: "Retail individual investors", share: "Not less than 35% of the net issue" },
  ],
  specialQuotas: [
    "Fresh issue only: all the money goes to the company. There is no offer for sale (RHP)",
    "Before the IPO the company placed shares worth ₹99 crore at ₹142 each, and the fresh issue was cut by that amount (RHP)",
    "The issue is fixed in rupees, so the number of shares is set by the final price; the share count here is at the upper band",
  ],
  timeline: {
    open: "2026-12-22",
    close: "2026-12-24",
    allotment: "2026-12-28",
    refunds: "2026-12-29",
    creditToDemat: "2026-12-29",
    listing: "2026-12-30",
  },
  registrar: { name: "MUFG Intime India Pvt. Ltd. (formerly Link Intime)", allotmentStatusUrl: "https://www.bseindia.com/investors/appli_check.aspx" },
  leadManagers: ["IIFL Capital Services Ltd."],
  objects: [
    "₹272.50 crore (₹2,725.00 million) for a new manufacturing facility (greenfield project) in Vapi, Gujarat",
    "₹65.00 crore (₹650.00 million) to repay or prepay some borrowings",
    "General corporate purposes: the amount will be fixed after the issue price is set, and cannot be more than 25% of the gross proceeds",
  ],
  financials: {
    basis: "restated standalone",
    rhpUnit: "₹ million",
    rhpPages: "61–62",
    periods: [
      { label: "FY 2024", endsOn: "2024-03-31", months: 12, revenue: mn(2_397.56), profitAfterTax: mn(255.94), netWorth: mn(1_864.79), totalBorrowings: mn(808.94), totalAssets: mn(3_387.58) },
      { label: "FY 2025", endsOn: "2025-03-31", months: 12, revenue: mn(3_625.47), profitAfterTax: mn(519.18), netWorth: mn(2_372.13), totalBorrowings: mn(2_007.03), totalAssets: mn(5_191.48) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(4_072.9), profitAfterTax: mn(582.22), netWorth: mn(2_941.87), totalBorrowings: mn(1_933.5), totalAssets: mn(5_733.4) },
      { label: "Q1 FY 2027", endsOn: "2026-06-30", months: 3, revenue: mn(1_062.6), profitAfterTax: mn(252.5), netWorth: mn(3_193.51), totalBorrowings: mn(1_448.38), totalAssets: mn(5_566.77) },
    ],
  },
  riskFactors: {
    section: { fromPage: 18 },
    listedIn: "the RHP dated 15 Dec 2026 (pp. 20–23)",
    items: [
      { text: "Hazardous materials: the company handles hazardous substances, and an industrial accident could hurt people, operations and results." },
      { text: "One location: all its manufacturing facilities are in Vapi, Gujarat." },
      { text: "End-use industries: it relies on industries such as textiles and pharmaceuticals." },
      { text: "Customers: it depends on its top 10 customers and has no long-term contracts with them." },
      { text: "New plant: the greenfield project in Vapi could be delayed or cost more than planned." },
    ],
  },
  documents: {
    rhp: "https://www.supreetchemicals.com/site/media/Supreet-Chemicals-Limited-RHP.pdf",
  },
  sources: [
    { label: "Red herring prospectus dated 15 Dec 2026 (company website)", url: "https://www.supreetchemicals.com/site/media/Supreet-Chemicals-Limited-RHP.pdf", kind: "official" },
    { label: "Price band ₹134–142 and ₹99 crore pre-IPO placement (CNBC-TV18)", url: "https://www.tradingview.com/news/cnbctv:5ee644c3c094b:0/", kind: "secondary" },
    { label: "Lot of 105 shares (Trendlyne)", url: "https://trendlyne.com/ipo/dashboard/", kind: "secondary" },
    { label: "Allotment, refund, credit and listing dates (IPO Guru)", url: "https://www.ipoguru.in/ipo/supreet-chemicals-ipo", kind: "secondary" },
    { label: "FY 2024–25 total borrowings cross-check (Chittorgarh)", url: "https://www.chittorgarh.com/ipo_faqs/supreet-chemicals-ipo/2598/", kind: "secondary" },
  ],
  verifiedOn: "2026-12-18",
  published: true,
};
