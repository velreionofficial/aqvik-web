import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the abridged prospectus, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 30 Dec 2026 against the ABRIDGED PROSPECTUS (SEBI) of the RHP dated 21 Dec 2026 and the
 * opening pages of the RHP on the company's website (both official):
 *   - Face value ₹5; fresh issue of up to ₹3,000.00 million and offer for sale of up to 1,27,36,000
 *     shares (Manak Chand Talera and Surendra Talera 49,33,766 each; Shakuntala Talera and Madhu
 *     Talera 14,34,234 each). No employee reservation.
 *   - Regulation 6(1): QIB not more than 50% (up to 60% of it for anchors), NII not less than 15%,
 *     retail not less than 35%. "Offer Structure" is RHP p. 469.
 *   - Anchor 24 Dec, bid/offer 28–30 Dec 2026; BRLM Pantomath Capital Advisors; registrar MUFG Intime
 *   - Objects (₹ million): 1,787.35 new project, 480.00 borrowings, GCP capped at 25% of gross proceeds.
 *   - Financials, ₹ million: H1 FY 2027 and FY 2026 are restated consolidated; FY 2025 and FY 2024
 *     are restated standalone, so each period's label says which. Total assets are not printed.
 *   - Risk factors: the first five in the abridged prospectus's order; section begins RHP p. 30.
 * An addendum to the RHP dated 24 Dec 2026 is on SEBI's filing list; it was not opened. A secondary
 * summary says it records a transfer of promoter shares, with the offer terms unchanged.
 * Price band ₹100–106, lot of 141 shares, anchor amount and the dates after closing are from market
 * sites (secondary). At ₹106: ₹300 crore ÷ ₹106 = 2,83,01,886 fresh shares, 4,10,37,886 in all.
 */
export const oswalCables: Ipo = {
  slug: "oswal-cables",
  company: "Oswal Cables Ltd.",
  about: "Makes cables and conductors for power transmission and distribution, renewable energy, railways and industry. Registered office in Jaipur.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 5_00,
  priceBand: { low: 100_00, high: 106_00 },
  lotSize: 141,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 4_10_37_886,
    totalAmount: 4_10_37_886 * 106_00,
    freshAmount: mn(3_000),
    offerForSaleAmount: 1_27_36_000 * 106_00,
  },
  reservations: [
    { category: "Qualified institutional buyers (QIB)", share: "Not more than 50% of the offer" },
    { category: "Non-institutional investors (NII / HNI)", share: "Not less than 15% of the offer" },
    { category: "Retail individual investors", share: "Not less than 35% of the offer" },
  ],
  specialQuotas: [
    "Fresh issue up to ₹300 crore goes to the company; the offer for sale of up to 1,27,36,000 shares goes to four promoter group selling shareholders (abridged prospectus)",
    "The fresh issue is fixed in rupees and the offer for sale in shares, so the totals here are at the upper price band",
  ],
  timeline: {
    open: "2026-12-28",
    close: "2026-12-30",
    allotment: "2026-12-31",
    refunds: "2027-01-01",
    creditToDemat: "2027-01-01",
    listing: "2027-01-04",
  },
  registrar: { name: "MUFG Intime India Pvt. Ltd. (formerly Link Intime)", allotmentStatusUrl: "https://www.bseindia.com/investors/appli_check.aspx" },
  leadManagers: ["Pantomath Capital Advisors Pvt. Ltd."],
  objects: [
    "₹178.74 crore (₹1,787.35 million) to set up a new project",
    "₹48.00 crore (₹480.00 million) to repay certain borrowings",
    "General corporate purposes: the amount will be fixed after the issue price is set, and cannot be more than 25% of the gross proceeds",
    "Money from the offer for sale goes to the selling shareholders, not the company",
  ],
  financials: {
    basis: "restated consolidated",
    rhpUnit: "₹ million",
    rhpPages: "323 onwards (figures here are from the abridged prospectus summary)",
    periods: [
      { label: "FY 2024 (standalone)", endsOn: "2024-03-31", months: 12, revenue: mn(4_877.51), profitAfterTax: mn(267.4), netWorth: mn(789.52), totalBorrowings: mn(1_043.4) },
      { label: "FY 2025 (standalone)", endsOn: "2025-03-31", months: 12, revenue: mn(6_304.24), profitAfterTax: mn(297.72), netWorth: mn(1_085.8), totalBorrowings: mn(1_184.27) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(6_147.69), profitAfterTax: mn(289.29), netWorth: mn(1_374.49), totalBorrowings: mn(2_333.18) },
      { label: "H1 FY 2027", endsOn: "2026-09-30", months: 6, revenue: mn(6_468.44), profitAfterTax: mn(442.3), netWorth: mn(1_817.73), totalBorrowings: mn(3_141.34) },
    ],
  },
  riskFactors: {
    section: { fromPage: 30 },
    listedIn: "the abridged prospectus of the RHP dated 21 Dec 2026",
    items: [
      { text: "Top ten customers: they brought more than 57% of operating revenue, and losing them could hurt results." },
      { text: "One industry: more than 80% of revenue came from energy transmission and distribution, so a slowdown there would affect revenue." },
      { text: "One plant: the business depends heavily on its Jaipur Unit-I." },
      { text: "Cash flow: it had negative operating cash flow in FY 2026." },
      { text: "Collections: it has had difficulty collecting some trade receivables in the past." },
    ],
  },
  documents: {
    rhp: "https://oswalcables.com/wp-content/uploads/2026/12/RHP.pdf",
    abridgedProspectus: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Oswal%20Cables%20IPO%20-%20Abridged%20Prospectus_p.pdf",
  },
  anchor: { allocatedOn: "2026-12-24", amount: 130_50_00_000_00 },
  sources: [
    { label: "Abridged prospectus of the RHP dated 21 Dec 2026 (SEBI website)", url: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Oswal%20Cables%20IPO%20-%20Abridged%20Prospectus_p.pdf", kind: "official" },
    { label: "Red herring prospectus dated 21 Dec 2026 (company website)", url: "https://oswalcables.com/wp-content/uploads/2026/12/RHP.pdf", kind: "official" },
    { label: "Price band ₹100–106, lot of 141 shares, anchor amount, and allotment, refund, credit and listing dates (Chittorgarh)", url: "https://www.chittorgarh.com/ipo/oswal-cables-ipo/2677/", kind: "secondary" },
    { label: "Financials, anchor and dates cross-check (Transique Advisors)", url: "https://www.transiqueadvisors.com/ipo-benchmarking/oswal-cables-ipo/", kind: "secondary" },
  ],
  verifiedOn: "2026-12-30",
  published: true,
};
