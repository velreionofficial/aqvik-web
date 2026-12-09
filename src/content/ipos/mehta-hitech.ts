import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the abridged prospectus, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 9 Dec 2026 against the ABRIDGED PROSPECTUS dated 1 Dec 2026 filed with SEBI (official),
 * whose page references are to the Red Herring Prospectus dated 1 Dec 2026:
 *   - Fresh issue of 63,96,000 shares, face value ₹10, no offer for sale; Regulation 6(1) issue;
 *     anchor 7 Dec, bid/issue 8–10 Dec 2026; BRLM Beeline Capital Advisors; registrar KFin
 *   - Objects (₹ million): 750.00 Sanand GIDC capex, 300.00 working capital, GCP [●] capped at 25%
 *   - Restated consolidated financial information (₹ million): RHP p. 401; summary in the abridged
 *     prospectus. Total assets are not given there, so they are left out.
 *   - Risk factors: the first five in the abridged prospectus's order; section begins RHP p. 26
 * Price band ₹225–240 and bid lot 60 come from the price band announcement as reported by the
 * secondary sources below (the advertisement itself could not be opened from here). They agree with
 * the share count: 63,96,000 × ₹240 = ₹153.50 crore, the issue size those sources report.
 * The QIB / NII / retail split is the one Regulation 6(1) of the SEBI ICDR Regulations sets; the
 * RHP's "Issue Structure" (p. 521) has the exact portions, including any employee portion.
 * Dates after closing are the T+3 timetable as reported, and are tentative.
 */
export const mehtaHitech: Ipo = {
  slug: "mehta-hitech-industries",
  company: "Mehta Hitech Industries Ltd.",
  about: "Makes CO2 and fiber laser machines, CNC routers and digital printers, and sells their maintenance, accessories and consumables, from units in Kathwada and Sanand GIDC, Ahmedabad.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 10_00,
  priceBand: { low: 225_00, high: 240_00 },
  lotSize: 60,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 63_96_000,
    totalAmount: 63_96_000 * 240_00,
    freshAmount: 63_96_000 * 240_00,
    offerForSaleAmount: 0,
  },
  reservations: [
    { category: "Qualified institutional buyers (QIB)", share: "Not more than 50% of the net issue (Regulation 6(1))" },
    { category: "Non-institutional investors (NII / HNI)", share: "Not less than 15% of the net issue" },
    { category: "Retail individual investors", share: "Not less than 35% of the net issue" },
  ],
  specialQuotas: [
    "The whole issue is a fresh issue of 63,96,000 shares; there is no offer for sale, so all the money goes to the company (abridged prospectus)",
    "Anchor investors bid on 7 Dec 2026. Any employee portion is set out in \"Issue Structure\", RHP p. 521",
  ],
  timeline: {
    open: "2026-12-08",
    close: "2026-12-10",
    allotment: "2026-12-11",
    listing: "2026-12-15",
  },
  registrar: { name: "KFin Technologies Ltd.", allotmentStatusUrl: "https://ipostatus.kfintech.com/" },
  leadManagers: ["Beeline Capital Advisors Pvt. Ltd."],
  objects: [
    "₹75.00 crore (₹750.00 million) for civil construction and plant and machinery at its Sanand GIDC facility",
    "₹30.00 crore (₹300.00 million) for working capital",
    "General corporate purposes: the amount will be fixed after the issue price is set, and cannot be more than 25% of the gross proceeds",
  ],
  financials: {
    basis: "restated consolidated",
    rhpUnit: "₹ million",
    rhpPages: "401 onwards (summary in the abridged prospectus)",
    periods: [
      { label: "FY 2024", endsOn: "2024-03-31", months: 12, revenue: mn(1_950.30), profitAfterTax: mn(66.14), netWorth: mn(227.96), totalBorrowings: mn(325.68) },
      { label: "FY 2025", endsOn: "2025-03-31", months: 12, revenue: mn(2_561.18), profitAfterTax: mn(185.29), netWorth: mn(413.53), totalBorrowings: mn(453.99) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(3_291.45), profitAfterTax: mn(119.78), netWorth: mn(689.82), totalBorrowings: mn(430.91) },
      { label: "Q1 FY 2027", endsOn: "2026-06-30", months: 3, revenue: mn(867.92), profitAfterTax: mn(43.16), netWorth: mn(729.82), totalBorrowings: mn(533.04) },
    ],
  },
  riskFactors: {
    section: { fromPage: 26 },
    listedIn: "the abridged prospectus dated 1 Dec 2026",
    items: [
      { text: "Leased premises: most of its units and its registered office are on leases of under a year; renewing them or moving could be costly or not possible." },
      { text: "Location: manufacturing is concentrated in Kathwada and Sanand GIDC in Ahmedabad, so a local disruption could affect the whole business." },
      { text: "Customers: its top 10 customers brought in 21.53% of revenue in the latest period reported; losing them would hurt results." },
      { text: "Cash flow: operating cash flow was negative in some earlier years and may be negative again." },
      { text: "Working capital: the business needs a lot of working capital, which it may not be able to fund through borrowing or its own cash." },
    ],
  },
  documents: {
    rhp: "https://www.sebi.gov.in/filings/public-issues/dec-2026/mehta-hitech-industries-limited-rhp_82713.html",
    abridgedProspectus: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Mehta%20Hitech%20Industries%20Limitd%20-%20Abridged%20Prospectus_p.pdf",
  },
  sources: [
    { label: "Abridged prospectus dated 1 Dec 2026 (SEBI website)", url: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Mehta%20Hitech%20Industries%20Limitd%20-%20Abridged%20Prospectus_p.pdf", kind: "official" },
    { label: "RHP and abridged prospectus filing (SEBI website)", url: "https://www.sebi.gov.in/filings/public-issues/dec-2026/mehta-hitech-industries-limited-rhp_82713.html", kind: "official" },
    { label: "Price band ₹225–240 and lot of 60 shares (Anand Rathi IPO page)", url: "https://anandrathi.com/blog/mehta-hitech-industries-ipo-details", kind: "secondary" },
    { label: "Listing date 15 Dec 2026 (Zerodha IPO page)", url: "https://zerodha.com/ipo/464258/mehta-hitech-industries", kind: "secondary" },
  ],
  verifiedOn: "2026-12-09",
  published: true,
};
