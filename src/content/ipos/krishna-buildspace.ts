import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the abridged prospectus, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 22 Dec 2026 against the ABRIDGED PROSPECTUS of the RHP dated 15 Dec 2026, filed with SEBI
 * (official):
 *   - Face value ₹10; fresh issue of up to 90,00,000 shares and offer for sale of up to 9,00,000
 *     shares (Mohanbhai Chanabhai Sorathiya 6,00,000; Jayantibhai Chanabhai Sorathia 3,00,000).
 *   - Regulation 6(1): QIB not more than 50%, NII not less than 15%, retail not less than 35%
 *     ("Offer Structure", RHP p. 521).
 *   - Anchor 21 Dec, bid/offer 22–24 Dec 2026; BRLM Mefcom Capital Markets; registrar MUFG Intime
 *   - Objects (₹ million): 800.00 working capital, 51.70 equipment and machinery, GCP [●] capped
 *     at 25% of gross proceeds.
 *   - Restated consolidated financial information, ₹ million, from the abridged prospectus summary.
 *     Total assets are not printed there.
 *   - Risk factors: the first five in the abridged prospectus's order; section begins RHP p. 26.
 * Price band ₹129–136, lot of 110 shares and the dates after closing are from market sites
 * (secondary). At ₹136: fresh ₹122.40 crore + OFS ₹12.24 crore = ₹134.64 crore.
 */
export const krishnaBuildspace: Ipo = {
  slug: "krishna-buildspace",
  company: "Krishna Buildspace Ltd.",
  about: "An engineering, procurement and construction (EPC) company that builds residential, commercial, industrial and infrastructure projects, mainly in Gujarat. Based in Ahmedabad.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 10_00,
  priceBand: { low: 129_00, high: 136_00 },
  lotSize: 110,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 99_00_000,
    totalAmount: 99_00_000 * 136_00,
    freshAmount: 90_00_000 * 136_00,
    offerForSaleAmount: 9_00_000 * 136_00,
  },
  reservations: [
    { category: "Qualified institutional buyers (QIB)", share: "Not more than 50% of the offer" },
    { category: "Non-institutional investors (NII / HNI)", share: "Not less than 15% of the offer" },
    { category: "Retail individual investors", share: "Not less than 35% of the offer" },
  ],
  specialQuotas: [
    "Fresh issue of 90,00,000 shares goes to the company; the offer for sale of 9,00,000 shares goes to two promoter selling shareholders (abridged prospectus)",
    "The issue is fixed in shares, so the rupee amounts here are at the upper price band",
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
  leadManagers: ["Mefcom Capital Markets Ltd."],
  objects: [
    "₹80.00 crore (₹800.00 million) for working capital",
    "₹5.17 crore (₹51.70 million) to buy construction equipment and machinery",
    "General corporate purposes: the amount will be fixed after the issue price is set, and cannot be more than 25% of the gross proceeds",
    "Money from the offer for sale goes to the selling shareholders, not the company",
  ],
  financials: {
    basis: "restated consolidated",
    rhpUnit: "₹ million",
    rhpPages: "345 onwards (figures here are from the abridged prospectus summary)",
    periods: [
      { label: "FY 2024", endsOn: "2024-03-31", months: 12, revenue: mn(1_720.83), profitAfterTax: mn(113), netWorth: mn(297.95), totalBorrowings: mn(521.72) },
      { label: "FY 2025", endsOn: "2025-03-31", months: 12, revenue: mn(1_832.87), profitAfterTax: mn(151.01), netWorth: mn(460.73), totalBorrowings: mn(594.59) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(2_558.14), profitAfterTax: mn(250.78), netWorth: mn(816.2), totalBorrowings: mn(774.03) },
      { label: "H1 FY 2027", endsOn: "2026-09-30", months: 6, revenue: mn(1_579.92), profitAfterTax: mn(139.97), netWorth: mn(953.96), totalBorrowings: mn(893.29) },
    ],
  },
  riskFactors: {
    section: { fromPage: 26 },
    listedIn: "the abridged prospectus of the RHP dated 15 Dec 2026",
    items: [
      { text: "Bidding: most projects are won through competitive bids, and it may fail to win contracts or finish them on time." },
      { text: "Government tenders: it depends heavily on tenders from public sector undertakings, which were about 24% to 73% of revenue in the periods shown." },
      { text: "Proceedings in Gujarat: there are proceedings over a show cause notice and a suspended \"AA\" class contractor registration." },
      { text: "Cash flow: it had negative net cash flow from operating and investing activities in past years." },
      { text: "Equipment orders: orders for the equipment to be bought from the issue money are not yet placed, so cost and time could overrun." },
    ],
  },
  documents: {
    rhp: "https://www.sebi.gov.in/filings/public-issues/dec-2026/krishna-buildspace-limited-rhp_106295.html",
    abridgedProspectus: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/KBL_Annexure%20II_Abridged%20Prospectus_p.pdf",
  },
  sources: [
    { label: "Abridged prospectus of the RHP dated 15 Dec 2026 (SEBI website)", url: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/KBL_Annexure%20II_Abridged%20Prospectus_p.pdf", kind: "official" },
    { label: "Red herring prospectus filing page (SEBI website)", url: "https://www.sebi.gov.in/filings/public-issues/dec-2026/krishna-buildspace-limited-rhp_106295.html", kind: "official" },
    { label: "Price band ₹129–136, lot of 110 shares, category split, and allotment, refund, credit and listing dates (Chittorgarh)", url: "https://www.chittorgarh.com/ipo/krishna-buildspace-ipo/2839/", kind: "secondary" },
    { label: "Price band and dates cross-check (Zee Business)", url: "https://www.zeebiz.com/markets/ipo/news-upcoming-ipos-next-week-dec-21-27-sagar-defence-2-more-mainboard-issues-worth-over-rs-3900-cr-to-open-price-bands-key-details-407350", kind: "secondary" },
  ],
  verifiedOn: "2026-12-22",
  published: true,
};
