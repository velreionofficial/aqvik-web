import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the abridged prospectus, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 9 Dec 2026 against the ABRIDGED PROSPECTUS filed with SEBI with the RED HERRING
 * PROSPECTUS dated 5 Dec 2026 (official):
 *   - Face value ₹1; fresh issue up to ₹33,500.00 million; no offer for sale; anchor 10 Dec,
 *     bid/issue 11–15 Dec 2026; eight BRLMs; registrar MUFG Intime
 *   - Objects (₹ million): 25,125.00 into Oravel Stays Singapore Pte. Ltd. to repay or prepay its
 *     borrowings; GCP [●] capped at 25%
 *   - Restated consolidated financial information (₹ million): RHP p. 633; summary in the abridged
 *     prospectus, which does not give total assets. The three months to 30 June 2025 are left out so
 *     periods stay in date order with one stub period, as on the other IPO pages.
 *   - Risk factors: the first five in the abridged prospectus's order; section begins RHP p. 31
 *   - Category split: "Issue Structure", RHP p. 1134 (not in the abridged prospectus)
 * Price band ₹12–13 and bid lot 1,153 are from the price band announcement as reported by the
 * secondary sources below. Share count: ₹3,350 crore ÷ ₹13, rounded down = 2,57,69,23,076
 * (AQVIK's arithmetic). Dates after closing are tentative.
 */
export const oravelStays: Ipo = {
  slug: "oravel-stays-prism",
  company: "Oravel Stays Ltd. (PRISM, parent of OYO)",
  about: "Technology-driven hospitality platform that connects owners and operators of hotels and homes (its \"Patrons\") with customers looking for short stays, under brands including OYO.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 1_00,
  priceBand: { low: 12_00, high: 13_00 },
  lotSize: 1_153,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 2_57_69_23_076,
    totalAmount: mn(33_500),
    freshAmount: mn(33_500),
    offerForSaleAmount: 0,
  },
  reservations: [
    { category: "QIB, NII and retail portions", share: "As set out in \"Issue Structure\", RHP p. 1134 (not stated in the abridged prospectus)" },
  ],
  specialQuotas: [
    "The whole issue is a fresh issue; there is no offer for sale, so all the money goes to the company (abridged prospectus)",
    "Anchor investors bid on 10 Dec 2026",
  ],
  timeline: {
    open: "2026-12-11",
    close: "2026-12-15",
    allotment: "2026-12-16",
    refunds: "2026-12-17",
    creditToDemat: "2026-12-17",
    listing: "2026-12-18",
  },
  registrar: { name: "MUFG Intime India Pvt. Ltd. (formerly Link Intime)", allotmentStatusUrl: "https://www.bseindia.com/investors/appli_check.aspx" },
  leadManagers: [
    "Axis Capital Ltd.",
    "Citigroup Global Markets India Pvt. Ltd.",
    "Goldman Sachs (India) Securities Pvt. Ltd.",
    "ICICI Securities Ltd.",
    "InCred Capital Financial Services Ltd.",
    "Intensive Fiscal Services Pvt. Ltd.",
    "JM Financial Ltd.",
    "SBI Capital Markets Ltd.",
  ],
  objects: [
    "₹2,512.50 crore (₹25,125.00 million) to invest in its subsidiary Oravel Stays Singapore Pte. Ltd., to repay or prepay certain of that subsidiary's borrowings",
    "General corporate purposes: the amount will be fixed after the issue price is set, and cannot be more than 25% of the gross proceeds",
  ],
  financials: {
    basis: "restated consolidated",
    rhpUnit: "₹ million",
    rhpPages: "633 onwards (summary in the abridged prospectus)",
    periods: [
      { label: "FY 2024", endsOn: "2024-03-31", months: 12, revenue: mn(53_887.89), profitAfterTax: mn(2_295.79), netWorth: mn(18_565.48), totalBorrowings: mn(36_029.72) },
      { label: "FY 2025", endsOn: "2025-03-31", months: 12, revenue: mn(62_528.31), profitAfterTax: mn(2_448.22), netWorth: mn(47_638.99), totalBorrowings: mn(71_440.51) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(93_579.84), profitAfterTax: mn(9_941.84), netWorth: mn(65_471.30), totalBorrowings: mn(78_095.56) },
      { label: "Q1 FY 2027", endsOn: "2026-06-30", months: 3, revenue: mn(28_138.88), profitAfterTax: mn(3_530.18), netWorth: mn(69_138.49), totalBorrowings: mn(78_007.26) },
    ],
  },
  riskFactors: {
    section: { fromPage: 31 },
    listedIn: "the abridged prospectus",
    items: [
      { text: "Outside India: 86.48% of revenue in the three months to 30 June 2026 came from outside India, so problems in those markets would hurt results." },
      { text: "Revenue mix: most revenue comes from selling stays and from booking commissions and royalties; a fall in either would hurt results." },
      { text: "Acquisitions: it may not integrate G6 Hospitality, CheckMyGuest, MadeComfy or future acquisitions well, or launch and grow new brands." },
      { text: "Reputation: negative public feedback, including media, legislative or government scrutiny, could damage the brand." },
      { text: "Retention: if it cannot keep its existing Patrons and customers, or win new ones at a reasonable cost, revenue could fall." },
    ],
  },
  documents: {
    rhp: "https://www.sebi.gov.in/sebi_data/attachdocs/dec-2026/1796628228140.PDF",
    abridgedProspectus: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Oravel%20Stays%20Limited%20-%20Abridged%20Prospectus_p.pdf",
  },
  sources: [
    { label: "Abridged prospectus with the RHP dated 5 Dec 2026 (SEBI website)", url: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Oravel%20Stays%20Limited%20-%20Abridged%20Prospectus_p.pdf", kind: "official" },
    { label: "RHP and abridged prospectus filing (SEBI website)", url: "https://www.sebi.gov.in/filings/public-issues/dec-2026/oravel-stays-limited-rhp_106105.html", kind: "official" },
    { label: "Price band ₹12–13 and lot of 1,153 shares (Bajaj Broking)", url: "https://www.bajajbroking.in/blog/prism-ipo-price-band-dates-lot-size-and-valuation", kind: "secondary" },
    { label: "Allotment, refund, credit and listing dates (PL Capital)", url: "https://www.plindia.com/news/oyo-parent-prism-ipo-opens-11-december-%E2%82%B93350-crore-issue-at-%E2%82%B912-13-price-band/", kind: "secondary" },
  ],
  verifiedOn: "2026-12-09",
  published: true,
};
