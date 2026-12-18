import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the abridged prospectus, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 18 Dec 2026 against the ABRIDGED PROSPECTUS dated 12 Dec 2026 filed with SEBI (official):
 *   - Face value ₹1; offer for sale only of up to 8,64,18,887 shares by the promoter South Asian
 *     Breweries Pte. Ltd.; no fresh issue, so the company receives no proceeds
 *   - Anchor 16 Dec, bid/offer 17–21 Dec 2026; BRLMs Kotak Mahindra Capital, Citigroup Global
 *     Markets India, J.P. Morgan India; registrar MUFG Intime
 *   - Restated consolidated financial information, ₹ million, from the abridged prospectus summary.
 *     "Revenue from operations" includes excise duty and fees; the abridged prospectus gives "Net
 *     Revenue" (revenue less excise duty and fees) separately in its KPI table. Borrowings are current
 *     borrowings, the only borrowings line printed. Total assets are not printed. The six months to
 *     30 Sep 2025 are left out so there is one stub period, as on the other IPO pages.
 *   - Risk factors: the first five in the abridged prospectus's order; section begins RHP p. 22
 *   - Category split: the abridged prospectus refers to "Offer Structure", RHP p. 463. The company is
 *     profitable and the 50% / 15% / 35% split below is the Regulation 6(1) split, as also reported by
 *     market sites.
 * Price band ₹404–425 and bid lot 35 are from the company's announcement as reported (Kotak Neo,
 * PL Capital, Univest), cross-checked across them. The RHP is published on the lead managers' sites
 * named in the Carlsberg Group announcement; the J.P. Morgan India IPO site is linked.
 * Dates after closing are tentative.
 */
export const carlsbergIndia: Ipo = {
  slug: "carlsberg-india",
  company: "Carlsberg India Ltd.",
  about: "Brews and sells beer in India under the Carlsberg, Tuborg and 1664 Blanc brands; part of the Denmark-based Carlsberg Group. Registered office in New Delhi.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 1_00,
  priceBand: { low: 404_00, high: 425_00 },
  lotSize: 35,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 8_64_18_887,
    totalAmount: 8_64_18_887 * 425_00,
    freshAmount: 0,
    offerForSaleAmount: 8_64_18_887 * 425_00,
  },
  reservations: [
    { category: "Qualified institutional buyers (QIB)", share: "Not more than 50% of the offer" },
    { category: "Non-institutional investors (NII / HNI)", share: "Not less than 15% of the offer" },
    { category: "Retail individual investors", share: "Not less than 35% of the offer" },
  ],
  specialQuotas: [
    "Offer for sale only: all 8,64,18,887 shares are sold by the promoter South Asian Breweries Pte. Ltd., so Carlsberg India itself receives no money from the IPO (abridged prospectus)",
    "Revenue below includes excise duty and fees. Net of these, revenue was ₹29,619.39 million (FY 2024), ₹34,382.59 million (FY 2025) and ₹38,919.56 million (FY 2026), as printed in the abridged prospectus",
    "Anchor investors bid on 16 Dec 2026. Any employee portion is set out in \"Offer Structure\", RHP p. 463",
  ],
  timeline: {
    open: "2026-12-17",
    close: "2026-12-21",
    allotment: "2026-12-22",
    refunds: "2026-12-23",
    creditToDemat: "2026-12-23",
    listing: "2026-12-24",
  },
  registrar: { name: "MUFG Intime India Pvt. Ltd. (formerly Link Intime)", allotmentStatusUrl: "https://www.bseindia.com/investors/appli_check.aspx" },
  leadManagers: ["Kotak Mahindra Capital Company Ltd.", "Citigroup Global Markets India Pvt. Ltd.", "J.P. Morgan India Pvt. Ltd."],
  objects: ["None for the company: the whole offer is a sale of existing shares, and the proceeds, after offer expenses and taxes, go to the selling shareholder"],
  financials: {
    basis: "restated consolidated",
    rhpUnit: "₹ million",
    rhpPages: "summary in the abridged prospectus dated 12 Dec 2026",
    periods: [
      { label: "FY 2024", endsOn: "2024-03-31", months: 12, revenue: mn(79_424.91), profitAfterTax: mn(3_210.25), netWorth: mn(18_234.54), totalBorrowings: mn(245.11) },
      { label: "FY 2025", endsOn: "2025-03-31", months: 12, revenue: mn(89_064.95), profitAfterTax: mn(4_379.43), netWorth: mn(22_613.97), totalBorrowings: mn(333.65) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(87_087.90), profitAfterTax: mn(5_345.07), netWorth: mn(21_493.13), totalBorrowings: mn(9.6) },
      { label: "H1 FY 2027", endsOn: "2026-09-30", months: 6, revenue: mn(54_964.62), profitAfterTax: mn(3_063.87), netWorth: mn(24_587.0), totalBorrowings: 0 },
    ],
  },
  riskFactors: {
    section: { fromPage: 22 },
    listedIn: "the abridged prospectus dated 12 Dec 2026",
    items: [
      { text: "Carlsberg Group: the company depends on Carlsberg Group entities, including for expanding its business." },
      { text: "Licences and law: alcoholic beverages need many licences and fall under complex, changing legal and tax rules." },
      { text: "Pricing: state and union territory rules can stop the company from changing its product prices." },
      { text: "One brand: most of its revenue comes from Tuborg Strong." },
      { text: "Advertising: Indian law restricts advertising of alcoholic beverages." },
    ],
  },
  documents: {
    rhp: "https://indiaipo.jpmorgan.com",
    abridgedProspectus: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Carlsberg%20India%20Limited%20-%20AP_p.pdf",
  },
  sources: [
    { label: "Abridged prospectus dated 12 Dec 2026 (SEBI website)", url: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Carlsberg%20India%20Limited%20-%20AP_p.pdf", kind: "official" },
    { label: "Carlsberg Group announcement: RHP filed 12 Dec 2026, offer 17–21 Dec, where the RHP is published", url: "https://www.carlsberggroup.com/newsroom/carlsberg-india-limited-announces-initial-public-offering/", kind: "official" },
    { label: "Price band ₹404–425, lot of 35 shares, 8,64,18,887 shares (PL Capital)", url: "https://www.plindia.com/news/carlsberg-india-ipo-price-band-set-at-₹404-425-issue-opens-december-17/", kind: "secondary" },
    { label: "Allotment, refund, credit and listing dates (Groww)", url: "https://groww.in/blog/carlsberg-india-ipo-to-open-on-december-17-2026-check-price-band-issue-size-and-key-details", kind: "secondary" },
  ],
  verifiedOn: "2026-12-18",
  published: true,
};
