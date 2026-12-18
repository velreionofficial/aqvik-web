import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the abridged prospectus, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 18 Dec 2026 against the ABRIDGED PROSPECTUS dated 14 Dec 2026 filed with SEBI and the
 * RED HERRING PROSPECTUS dated 14 Dec 2026 on BSE (official):
 *   - Face value ₹5; fresh issue ₹9,250.00 million; offer for sale ₹1,750.00 million by three
 *     promoter group shareholders; total ₹11,000.00 million; Regulation 6(1)
 *   - Anchor 17 Dec, bid/offer 18–22 Dec 2026; BRLMs IIFL Capital Services, Axis Capital; registrar
 *     MUFG Intime
 *   - Objects (₹ million): 5,149.69 capex for MPCVD machine manufacturing and captive installation,
 *     742.67 construction of a corporate house in Surat, 750.00 repay/prepay borrowings, GCP [●]
 *   - Restated consolidated financial information (₹ million) from the abridged prospectus summary,
 *     which does not give total assets
 *   - Risk factors: the first five in the abridged prospectus's order; section begins RHP p. 22.
 *     "Offer Structure" is RHP p. 482.
 * Price band ₹512–539 and lot 27 are from the price band announcement as reported by market sites.
 * The offer is set in rupees, so share counts depend on the final price. Shares at the upper band:
 * ₹925 crore ÷ ₹539 = 1,71,61,410 fresh and ₹175 crore ÷ ₹539 = 32,46,753 OFS, 2,04,08,163 in all.
 * Dates after closing are tentative (25 Dec is a market holiday).
 */
export const anjaliLabtech: Ipo = {
  slug: "anjali-labtech",
  company: "Anjali LabTech Ltd.",
  about: "Makes MPCVD machines used to grow lab-grown diamonds, grows and polishes lab-grown diamonds, and makes studded jewellery. Registered office in Surat, Gujarat.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 5_00,
  priceBand: { low: 512_00, high: 539_00 },
  lotSize: 27,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 2_04_08_163,
    totalAmount: mn(11_000),
    freshAmount: mn(9_250),
    offerForSaleAmount: mn(1_750),
  },
  reservations: [
    { category: "Qualified institutional buyers (QIB)", share: "Not more than 50% of the net offer" },
    { category: "Non-institutional investors (NII / HNI)", share: "Not less than 15% of the net offer" },
    { category: "Retail individual investors", share: "Not less than 35% of the net offer" },
  ],
  specialQuotas: [
    "Fresh issue of ₹925 crore goes to the company; the offer for sale of ₹175 crore goes to three promoter group shareholders, not the company (abridged prospectus)",
    "The offer is fixed in rupees, so the number of shares is set by the final price; the share count here is at the upper band",
    "Anchor investors bid on 17 Dec 2026. Any employee portion is set out in \"Offer Structure\", RHP p. 482",
  ],
  timeline: {
    open: "2026-12-18",
    close: "2026-12-22",
    allotment: "2026-12-23",
    refunds: "2026-12-24",
    creditToDemat: "2026-12-24",
    listing: "2026-12-28",
  },
  registrar: { name: "MUFG Intime India Pvt. Ltd. (formerly Link Intime)", allotmentStatusUrl: "https://www.bseindia.com/investors/appli_check.aspx" },
  leadManagers: ["IIFL Capital Services Ltd.", "Axis Capital Ltd."],
  objects: [
    "₹514.97 crore (₹5,149.69 million) for capital expenditure on manufacturing MPCVD machines and installing them for its own use",
    "₹74.27 crore (₹742.67 million) to build a corporate house in Surat",
    "₹75.00 crore (₹750.00 million) to repay or prepay some borrowings",
    "General corporate purposes: the amount will be fixed after the issue price is set",
  ],
  financials: {
    basis: "restated consolidated",
    rhpUnit: "₹ million",
    rhpPages: "summary in the abridged prospectus dated 14 Dec 2026",
    periods: [
      { label: "FY 2024", endsOn: "2024-03-31", months: 12, revenue: mn(2_231.87), profitAfterTax: mn(900.61), netWorth: mn(1_723.31), totalBorrowings: mn(189.45) },
      { label: "FY 2025", endsOn: "2025-03-31", months: 12, revenue: mn(4_725.0), profitAfterTax: mn(1_467.88), netWorth: mn(3_185.63), totalBorrowings: mn(1_119.41) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(6_155.13), profitAfterTax: mn(2_009.23), netWorth: mn(5_189.63), totalBorrowings: mn(1_378.29) },
      { label: "Q1 FY 2027", endsOn: "2026-06-30", months: 3, revenue: mn(2_390.6), profitAfterTax: mn(775.84), netWorth: mn(5_964.98), totalBorrowings: mn(1_461.48) },
    ],
  },
  riskFactors: {
    section: { fromPage: 22 },
    listedIn: "the abridged prospectus dated 14 Dec 2026",
    items: [
      { text: "Short history: the company was incorporated in Fiscal 2022, so it has a limited operating history." },
      { text: "MPCVD machines: sales of these machines were 38.95% of revenue in the three months to 30 Jun 2026." },
      { text: "Customers: the top 10 customers gave 65.12% of revenue in the same period." },
      { text: "Tariffs: United States tariffs and other trade measures on diamond products from India could affect the business." },
      { text: "Markets: it depends on both domestic and export markets; exports were 27.51% of revenue in the same period." },
    ],
  },
  documents: {
    rhp: "https://www.bseindia.com/corporates/download/318848/IPO%20Open/RHPSigned_20261216212745.pdf",
    abridgedProspectus: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Anjali%20LabTech%20Limited-p_p.PDF",
  },
  sources: [
    { label: "Abridged prospectus dated 14 Dec 2026 (SEBI website)", url: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Anjali%20LabTech%20Limited-p_p.PDF", kind: "official" },
    { label: "Red herring prospectus dated 14 Dec 2026 (BSE)", url: "https://www.bseindia.com/corporates/download/318848/IPO%20Open/RHPSigned_20261216212745.pdf", kind: "official" },
    { label: "Price band ₹512–539, lot of 27 shares, retail maximum and dates after closing (IPO Guru)", url: "https://www.ipoguru.in/ipo/anjali-labtech-ipo", kind: "secondary" },
  ],
  verifiedOn: "2026-12-18",
  published: true,
};
