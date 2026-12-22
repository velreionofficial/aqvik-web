import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the RHP, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 22 Dec 2026 against the RED HERRING PROSPECTUS dated 17 Dec 2026 on the company's website
 * (official):
 *   - Face value ₹2; offer for sale only of up to 1,61,91,500 shares (Amita Gupta 55,00,000; RKG
 *     Enterprises Pvt. Ltd. 79,82,800; Arun Gupta HUF 26,58,700; Rahul Jain 50,000). No fresh issue,
 *     so the company receives no proceeds ("The Offer", RHP pp. 68–69).
 *   - Regulation 6(1): QIB not more than 50%, NII not less than 15%, retail not less than 35%
 *   - Anchor 24 Dec, bid/offer 28–30 Dec 2026; BRLM Motilal Oswal Investment Advisors; registrar
 *     Bigshare Services
 *   - Summary financial information (₹ million, RHP pp. 76–79). The balance sheet has no total
 *     borrowings line, so total borrowings = non-current + current borrowings; FY 2024–26 match the
 *     totals market sites print. The summary is titled "restated" only; the RHP's peer comparison
 *     table labels the company's figures "Standalone", so the basis is entered as standalone.
 *     The three months to 30 Jun 2026 show a loss after tax of ₹22.70 million.
 *   - Risk factors: the first five as the RHP lists them (pp. 20–25); the section runs RHP pp. 20–66.
 * Price band ₹252–265 and the bid lot of 56 shares are from the company's price band announcement
 * as reported (Metro Vaartha, Mediabrief). Dates after closing are from market sites and tentative.
 */
export const translineTechnologies: Ipo = {
  slug: "transline-technologies",
  company: "Transline Technologies Ltd.",
  about: "Provides video surveillance, biometric authentication and IT infrastructure systems and related software, largely to government customers. Based in New Delhi.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 2_00,
  priceBand: { low: 252_00, high: 265_00 },
  lotSize: 56,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 1_61_91_500,
    totalAmount: 1_61_91_500 * 265_00,
    freshAmount: 0,
    offerForSaleAmount: 1_61_91_500 * 265_00,
  },
  reservations: [
    { category: "Qualified institutional buyers (QIB)", share: "Not more than 50% of the offer" },
    { category: "Non-institutional investors (NII / HNI)", share: "Not less than 15% of the offer" },
    { category: "Retail individual investors", share: "Not less than 35% of the offer" },
  ],
  specialQuotas: [
    "Offer for sale only: all the money goes to the selling shareholders (three promoter-side sellers and one other shareholder). The company gets nothing from this issue (RHP)",
    "The issue is fixed in shares, so the rupee amount here is at the upper price band",
  ],
  timeline: {
    open: "2026-12-28",
    close: "2026-12-30",
    allotment: "2026-12-31",
    refunds: "2027-01-01",
    creditToDemat: "2027-01-01",
    listing: "2027-01-04",
  },
  registrar: { name: "Bigshare Services Pvt. Ltd.", allotmentStatusUrl: "https://www.bseindia.com/investors/appli_check.aspx" },
  leadManagers: ["Motilal Oswal Investment Advisors Ltd."],
  objects: [
    "The company will not receive any money from this issue. The whole amount goes to the selling shareholders, after their share of the issue expenses",
  ],
  financials: {
    basis: "restated standalone",
    rhpUnit: "₹ million",
    rhpPages: "76–79",
    periods: [
      { label: "FY 2024", endsOn: "2024-03-31", months: 12, revenue: mn(2_258.93), profitAfterTax: mn(354.67), netWorth: mn(836.99), totalBorrowings: mn(414.26), totalAssets: mn(2_194.99) },
      { label: "FY 2025", endsOn: "2025-03-31", months: 12, revenue: mn(3_710.78), profitAfterTax: mn(483.33), netWorth: mn(1_785.6), totalBorrowings: mn(860.84), totalAssets: mn(3_974.74) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(4_884.59), profitAfterTax: mn(702.77), netWorth: mn(2_490.87), totalBorrowings: mn(1_107.12), totalAssets: mn(5_481.12) },
      { label: "Q1 FY 2027", endsOn: "2026-06-30", months: 3, revenue: mn(469.31), profitAfterTax: mn(-22.7), netWorth: mn(2_468.41), totalBorrowings: mn(1_137.18), totalAssets: mn(4_354.48) },
    ],
  },
  riskFactors: {
    section: { fromPage: 20, toPage: 66 },
    items: [
      { text: "Government customers: revenue depends heavily on government customers, whose tenders, payments and project plans can be delayed or changed.", rhpPage: 20 },
      { text: "Suppliers: it buys most equipment and software from third parties and has no long-term supply contracts.", rhpPage: 21 },
      { text: "Top 10 customers: a large share of revenue comes from its ten biggest customers.", rhpPage: 23 },
      { text: "Order book: the order book of ₹1,400.23 million may not turn into revenue, as projects can be delayed, changed or cancelled.", rhpPage: 24 },
      { text: "Few business lines: video surveillance, biometrics and IT infrastructure bring most of the revenue (81.52% in the three months to 30 Jun 2026).", rhpPage: 25 },
    ],
  },
  documents: {
    rhp: "https://translineindia.com/documents/ipo-documents/rhp.pdf",
  },
  sources: [
    { label: "Red herring prospectus dated 17 Dec 2026 (company website)", url: "https://translineindia.com/documents/ipo-documents/rhp.pdf", kind: "official" },
    { label: "Price band ₹252–265 and bid lot of 56 shares: company announcement as reported (Metro Vaartha)", url: "https://english.metrovaartha.com/economy/market/transline-technologies-limited-initial-public-offer-to-open-on-december-28-2026", kind: "secondary" },
    { label: "Price band cross-check (Mediabrief)", url: "https://mediabrief.com/transline-technologies-sets-ipo-price-band-at-%E2%82%B9252-%E2%82%B9265/", kind: "secondary" },
    { label: "Allotment, refund, credit and listing dates; borrowings cross-check (Chittorgarh)", url: "https://www.chittorgarh.com/ipo/transline-technologies-ipo/2575/", kind: "secondary" },
  ],
  verifiedOn: "2026-12-22",
  published: true,
};
