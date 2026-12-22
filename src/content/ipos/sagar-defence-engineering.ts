import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the abridged prospectus, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 22 Dec 2026 against the ABRIDGED PROSPECTUS of the RHP dated 16 Dec 2026, filed with SEBI
 * (official). The full RHP on the SEBI website could not be opened on the day, so it is linked but
 * was not read:
 *   - Face value ₹2; fresh issue of up to ₹12,000.00 million and offer for sale of up to ₹22,095.00
 *     million. A pre-IPO placement of 3,08,41,986 shares at ₹97.27 (₹3,000.00 million) was made.
 *   - Offer under Regulation 6(2) (the company did not meet Regulations 6(1)(a) and 6(1)(c)), so
 *     QIB not less than 75%, NII not more than 15%, retail not more than 10% of the net offer.
 *   - Anchor 21 Dec, bid/offer 22–24 Dec 2026; BRLMs JM Financial, IIFL Capital Services, Kotak
 *     Mahindra Capital, UBS Securities India; registrar MUFG Intime
 *   - Objects (₹ million): 7,247.80 campus at Juvvaladinne Fishing Harbor, Nellore; 827.24 machinery
 *     for Chakan, Pune; 1,700.00 research and development; acquisitions and GCP [●], capped at 35%.
 *   - Financial summary, ₹ million, "derived from Restated Financial Information". The abridged
 *     prospectus does not say consolidated or standalone; it refers to "our Subsidiary", so the
 *     basis is entered as consolidated. The only borrowings line printed is "Total borrowings and
 *     lease liabilities", so the borrowings figures include lease liabilities. Total assets are not
 *     printed.
 *   - Risk factors: the first five in the abridged prospectus's order; section begins RHP p. 21.
 *     "Offer Structure" is RHP p. 460; Restated Financial Information begins RHP p. 311.
 * Price band ₹93–98, lot of 153 shares, the employee quota and the dates after closing are from
 * market sites (secondary). Shares at the upper band: ₹3,409.50 crore ÷ ₹98 = 34,79,08,162.
 */
export const sagarDefenceEngineering: Ipo = {
  slug: "sagar-defence-engineering",
  company: "Sagar Defence Engineering Ltd.",
  about: "Designs and makes unmanned systems for sea surface, underwater, air and land use, mainly for Indian defence customers. Registered office in Mumbai; facilities at Chakan, Pune.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 2_00,
  priceBand: { low: 93_00, high: 98_00 },
  lotSize: 153,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 34_79_08_162,
    totalAmount: mn(34_095),
    freshAmount: mn(12_000),
    offerForSaleAmount: mn(22_095),
  },
  reservations: [
    { category: "Qualified institutional buyers (QIB)", share: "Not less than 75% of the net offer" },
    { category: "Non-institutional investors (NII / HNI)", share: "Not more than 15% of the net offer" },
    { category: "Retail individual investors", share: "Not more than 10% of the net offer" },
  ],
  specialQuotas: [
    "The offer is made under Regulation 6(2) of the SEBI ICDR Regulations, so the retail portion is at most 10% of the net offer (abridged prospectus)",
    "Fresh issue up to ₹1,200 crore goes to the company; offer for sale up to ₹2,209.50 crore goes to the selling shareholders (abridged prospectus)",
    "Before the IPO the company placed 3,08,41,986 shares at ₹97.27 each, raising ₹300 crore (abridged prospectus)",
    "A small portion is reserved for eligible employees, reported by market sites as about 2.3 lakh shares at a ₹9 per share discount; see \"Offer Structure\", RHP p. 460",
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
  leadManagers: ["JM Financial Ltd.", "IIFL Capital Services Ltd.", "Kotak Mahindra Capital Company Ltd.", "UBS Securities India Pvt. Ltd."],
  objects: [
    "₹724.78 crore (₹7,247.80 million) to build a manufacturing and technology campus at Juvvaladinne Fishing Harbor, Nellore district, Andhra Pradesh",
    "₹82.72 crore (₹827.24 million) for new machinery at its Chakan, Pune facilities",
    "₹170.00 crore (₹1,700.00 million) for research and development",
    "Acquisitions not yet identified, other strategic initiatives and general corporate purposes: the amount will be fixed later, and cannot be more than 35% of the gross proceeds and pre-IPO proceeds",
  ],
  financials: {
    basis: "restated consolidated",
    rhpUnit: "₹ million",
    rhpPages: "311 onwards (figures here are from the abridged prospectus summary)",
    periods: [
      { label: "FY 2024", endsOn: "2024-03-31", months: 12, revenue: mn(395.01), profitAfterTax: mn(-62.6), netWorth: mn(-14.37), totalBorrowings: mn(728.19) },
      { label: "FY 2025", endsOn: "2025-03-31", months: 12, revenue: mn(1_038.77), profitAfterTax: mn(308.58), netWorth: mn(2_679.78), totalBorrowings: mn(469.6) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(2_545.88), profitAfterTax: mn(879.03), netWorth: mn(4_514.42), totalBorrowings: mn(824.2) },
      { label: "H1 FY 2027", endsOn: "2026-09-30", months: 6, revenue: mn(2_222.41), profitAfterTax: mn(1_016.12), netWorth: mn(6_518.04), totalBorrowings: mn(1_985.06) },
    ],
  },
  riskFactors: {
    section: { fromPage: 21 },
    listedIn: "the abridged prospectus of the RHP dated 16 Dec 2026",
    items: [
      { text: "One customer group: almost all its revenue comes from the Government of India, and fewer, delayed or cancelled orders would hurt the business." },
      { text: "Fast growth: the growth in revenue and profit from FY 2024 to FY 2026 may not continue." },
      { text: "New campus: construction of the Andhra Pradesh campus has not started, and the company has not built a coastal facility before." },
      { text: "Development programmes: they can be delayed, cut or cancelled, which could force it to write off development costs or inventory." },
      { text: "Leased land: its Chakan facilities are on MIDC land leased to a related party in the promoter group." },
    ],
  },
  documents: {
    rhp: "https://www.sebi.gov.in/filings/public-issues/dec-2026/sagar-defence-engineering-limite-rhp_106311.html",
    abridgedProspectus: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Sagar%20Defence%20Engineering%20Limite%20-%20AP_p.pdf",
  },
  sources: [
    { label: "Abridged prospectus of the RHP dated 16 Dec 2026 (SEBI website); its borrowings line includes lease liabilities", url: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Sagar%20Defence%20Engineering%20Limite%20-%20AP_p.pdf", kind: "official" },
    { label: "Red herring prospectus filing page (SEBI website)", url: "https://www.sebi.gov.in/filings/public-issues/dec-2026/sagar-defence-engineering-limite-rhp_106311.html", kind: "official" },
    { label: "Price band ₹93–98, lot of 153 shares, employee quota, and allotment, refund, credit and listing dates (Chittorgarh)", url: "https://www.chittorgarh.com/ipo/sagar-defence-engineering-ipo/3233/", kind: "secondary" },
    { label: "Price band and dates cross-check (Zee Business)", url: "https://www.zeebiz.com/markets/ipo/news-upcoming-ipos-next-week-dec-21-27-sagar-defence-2-more-mainboard-issues-worth-over-rs-3900-cr-to-open-price-bands-key-details-407350", kind: "secondary" },
  ],
  verifiedOn: "2026-12-22",
  published: true,
};
