import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the abridged prospectus, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 13 Dec 2026 against the ABRIDGED PROSPECTUS dated 4 Dec 2026 (official, on the company's
 * website) and the RED HERRING PROSPECTUS dated 4 Dec 2026 (hosted by lead manager IIFL Capital):
 *   - Face value ₹5; fresh issue ₹6,800.00 million; offer for sale up to ₹2,870.00 million by the
 *     promoter group (LBIC Engineering 1,080, Kishan Dhanuka 760, Amit Dhanuka 410, Nikunj Dhanuka 260,
 *     Nishit Dhanuka 260, Kishan Dhanuka & Sons HUF 100); total ₹9,670.00 million
 *   - Anchor 9 Dec, bid/offer 10–14 Dec 2026; BRLMs IIFL Capital, Motilal Oswal, Nuvama; registrar MUFG Intime
 *   - Objects (₹ million): 2,650.27 Haldia facility expansion, 2,500.00 repay/prepay borrowings, GCP [●]
 *   - Restated financial information (₹ million): RHP p. 317. The company has subsidiaries and the
 *     summary is taken as the consolidated one; the abridged prospectus does not give total assets.
 *   - Risk factors: the first five in the abridged prospectus's order; section begins RHP p. 23
 * Price band ₹400–422 and bid lot 35 are quoted word for word from the company's price band press release
 * of 7 Dec 2026 ("Price band of Rs 400 – Rs 422 per Equity Share", "Minimum Bid Lot is 35 Equity
 * Shares"), cross-checked against several market sites. Total of 2,29,14,692 shares at ₹422 is as quoted
 * from the offer document by Capital Market; fresh 1,61,13,744 (₹680 crore ÷ ₹422, rounded down), so the
 * OFS is 68,00,948. The QIB / NII / retail split is the one Regulation 6(1) of the SEBI ICDR Regulations
 * sets. Dates after closing are tentative.
 */
export const lalbabaEngineering: Ipo = {
  slug: "lalbaba-engineering",
  company: "Lalbaba Engineering Ltd.",
  about: "Engineering company that makes seamless tubes, precision forgings and integrated rail systems, with three of its four plants in West Bengal. Registered office in Haldia, corporate office in Kolkata.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 5_00,
  priceBand: { low: 400_00, high: 422_00 },
  lotSize: 35,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 2_29_14_692,
    totalAmount: mn(9_670),
    freshAmount: mn(6_800),
    offerForSaleAmount: mn(2_870),
  },
  reservations: [
    { category: "Qualified institutional buyers (QIB)", share: "Not more than 50% of the net offer (Regulation 6(1))" },
    { category: "Non-institutional investors (NII / HNI)", share: "Not less than 15% of the net offer" },
    { category: "Retail individual investors", share: "Not less than 35% of the net offer" },
  ],
  specialQuotas: [
    "₹680 crore fresh issue goes to the company; the ₹287 crore offer for sale goes to the promoter group, not the company (abridged prospectus)",
    "Anchor investors bid on 9 Dec 2026. Any employee portion and discount are set out in the RHP's \"Offer Structure\"",
  ],
  timeline: {
    open: "2026-12-10",
    close: "2026-12-14",
    allotment: "2026-12-15",
    listing: "2026-12-17",
  },
  registrar: { name: "MUFG Intime India Pvt. Ltd. (formerly Link Intime)", allotmentStatusUrl: "https://www.bseindia.com/investors/appli_check.aspx" },
  leadManagers: ["IIFL Capital Services Ltd.", "Motilal Oswal Investment Advisors Ltd.", "Nuvama Wealth Management Ltd."],
  objects: [
    "₹265.03 crore (₹2,650.27 million) to expand the Haldia facility",
    "₹250.00 crore (₹2,500.00 million) to repay or prepay some borrowings",
    "General corporate purposes: the amount will be fixed after the issue price is set, and cannot be more than 25% of the fresh issue's gross proceeds",
  ],
  financials: {
    basis: "restated consolidated",
    rhpUnit: "₹ million",
    rhpPages: "317 onwards (summary in the abridged prospectus)",
    periods: [
      { label: "FY 2024", endsOn: "2024-03-31", months: 12, revenue: mn(5_995.01), profitAfterTax: mn(266.08), netWorth: mn(1_408.54), totalBorrowings: mn(1_970.20) },
      { label: "FY 2025", endsOn: "2025-03-31", months: 12, revenue: mn(7_716.07), profitAfterTax: mn(424.42), netWorth: mn(1_816.30), totalBorrowings: mn(2_647.24) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(10_937.25), profitAfterTax: mn(713.56), netWorth: mn(2_411.51), totalBorrowings: mn(3_692.21) },
      { label: "Q1 FY 2027", endsOn: "2026-06-30", months: 3, revenue: mn(2_203.59), profitAfterTax: mn(146.93), netWorth: mn(2_530.84), totalBorrowings: mn(3_420.31) },
    ],
  },
  riskFactors: {
    section: { fromPage: 23 },
    listedIn: "the abridged prospectus dated 4 Dec 2026",
    items: [
      { text: "Two verticals: most revenue comes from tubular solutions and rail systems." },
      { text: "Sectors: a downturn in railways, energy, industrial infrastructure or automotive would hurt demand." },
      { text: "Indian Railways: a large part of the business depends on contracts from Indian Railways and related entities." },
      { text: "Haldia expansion: the capex plan carries execution, cost and approval risks." },
      { text: "Location: three of its four plants are in West Bengal, so a regional disruption could affect output." },
    ],
  },
  documents: {
    rhp: "https://www.iiflcapital.com/institutional-equities/upload/investmentbanking/prospects/lalbaba_engineering_limited_-_red_herring_prospectus.pdf",
    abridgedProspectus: "https://lalbabagroup.com/pdf/Abridged-Prospectus.pdf",
  },
  sources: [
    { label: "Abridged prospectus dated 4 Dec 2026 (company website)", url: "https://lalbabagroup.com/pdf/Abridged-Prospectus.pdf", kind: "official" },
    { label: "Red herring prospectus dated 4 Dec 2026 (IIFL Capital, lead manager)", url: "https://www.iiflcapital.com/institutional-equities/upload/investmentbanking/prospects/lalbaba_engineering_limited_-_red_herring_prospectus.pdf", kind: "official" },
    { label: "Price band ₹400–422 and lot of 35 shares, company press release of 7 Dec 2026 as published (Orient Publication)", url: "https://www.orientpublication.com/2026/12/lalbaba-engineering-limiteds-initial.html", kind: "secondary" },
    { label: "Total of 2,29,14,692 shares at ₹422, quoted from the offer document (Capital Market, via SMS Financial)", url: "https://www.smsfinancial.com/IPO/IPO-Synopsis/Lalbaba-Engineering-Ltd/96011/1", kind: "secondary" },
    { label: "Listing date 17 Dec 2026, tentative (Alphave)", url: "https://www.alphave.in/ipo/lalbaba-engineering/drhp", kind: "secondary" },
  ],
  verifiedOn: "2026-12-13",
  published: true,
};
