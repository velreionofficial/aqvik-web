import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ lakh, as printed in the abridged prospectus, to paise. */
const lakh = (x: number) => Math.round(x * 1_00_000_00);

/**
 * Checked on 30 Dec 2026 against the ABRIDGED PROSPECTUS (SEBI) of the RHP dated 19 Dec 2026 and the
 * opening pages of the RHP on the company's website (both official):
 *   - Face value ₹10; fresh issue of up to 2,12,00,000 shares and offer for sale of up to 52,00,000
 *     shares (Greta Industries Pte Ltd. 47,00,000; Orient Dealtrade Pvt. Ltd. 5,00,000).
 *   - Employee reservation of up to 1,00,000 shares. Net offer: QIB not more than 1%, NII not less
 *     than 29%, retail not less than 70%; no anchor portion. "Offer Structure" is RHP p. 405.
 *   - Bid/offer 28–30 Dec 2026; BRLM Choice Capital Advisors; registrar MUFG Intime
 *   - Objects (₹ lakh): 7,000.00 borrowings, GCP capped at 25% of gross proceeds.
 *   - Financials, ₹ lakh: Q1 FY 2027 and FY 2026 are restated consolidated; FY 2025 and FY 2024 are
 *     standalone, so each period's label says which. Total assets are not printed.
 *   - Risk factors: the first five in the abridged prospectus's order; section begins RHP p. 25.
 * Price band ₹52–57, lot of 260 shares, the ₹5 employee discount and the dates after closing are from
 * market sites (secondary). At ₹57, with employee shares at ₹52: fresh ₹120.79 crore + offer for sale
 * ₹29.64 crore = ₹150.43 crore.
 */
export const shriramFoodIndustry: Ipo = {
  slug: "shriram-food-industry",
  company: "Shriram Food Industry Ltd.",
  about: "Exports parboiled, white and broken rice to business customers; trading in procured rice brings most of its revenue. Registered office in Nagpur district, Maharashtra.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 10_00,
  priceBand: { low: 52_00, high: 57_00 },
  lotSize: 260,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 2_64_00_000,
    totalAmount: 2_63_00_000 * 57_00 + 1_00_000 * 52_00,
    freshAmount: 2_11_00_000 * 57_00 + 1_00_000 * 52_00,
    offerForSaleAmount: 52_00_000 * 57_00,
  },
  reservations: [
    { category: "Qualified institutional buyers (QIB)", share: "Not more than 1% of the net offer" },
    { category: "Non-institutional investors (NII / HNI)", share: "Not less than 29% of the net offer" },
    { category: "Retail individual investors", share: "Not less than 70% of the net offer" },
  ],
  employeeDiscount: 5_00,
  specialQuotas: [
    "Up to 1,00,000 shares are reserved for eligible employees (RHP); market sites report a ₹5 per share discount for them",
    "There is no anchor investor portion, and institutions get at most 1% of the net offer (abridged prospectus and RHP)",
    "Fresh issue of up to 2,12,00,000 shares goes to the company; the offer for sale of up to 52,00,000 shares goes to two promoter selling shareholders (abridged prospectus)",
    "The issue is fixed in shares, so the rupee amounts here are at the upper price band, with employee shares at the discounted price",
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
  leadManagers: ["Choice Capital Advisors Pvt. Ltd."],
  objects: [
    "₹70.00 crore (₹7,000.00 lakh) to repay certain borrowings",
    "General corporate purposes: the amount will be fixed after the issue price is set, and cannot be more than 25% of the gross proceeds",
    "Money from the offer for sale goes to the selling shareholders, not the company",
  ],
  financials: {
    basis: "restated consolidated",
    rhpUnit: "₹ lakh",
    rhpPages: "276 onwards (figures here are from the abridged prospectus summary)",
    periods: [
      { label: "FY 2024 (standalone)", endsOn: "2024-03-31", months: 12, revenue: lakh(66_604.88), profitAfterTax: lakh(1_447.87), netWorth: lakh(10_295.65), totalBorrowings: lakh(2_402.89) },
      { label: "FY 2025 (standalone)", endsOn: "2025-03-31", months: 12, revenue: lakh(1_35_944.79), profitAfterTax: lakh(4_276.11), netWorth: lakh(14_569.08), totalBorrowings: lakh(22_236.39) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: lakh(1_34_614.73), profitAfterTax: lakh(3_235.11), netWorth: lakh(17_745.31), totalBorrowings: lakh(16_283.27) },
      { label: "Q1 FY 2027", endsOn: "2026-06-30", months: 3, revenue: lakh(50_722.35), profitAfterTax: lakh(1_376.45), netWorth: lakh(19_135.7), totalBorrowings: lakh(25_450.54) },
    ],
  },
  riskFactors: {
    section: { fromPage: 25 },
    listedIn: "the abridged prospectus of the RHP dated 19 Dec 2026",
    items: [
      { text: "Rice exports: the business depends on them, and its registration for rice exports to China was suspended in March 2026." },
      { text: "Few products: it depends on a limited number of rice categories." },
      { text: "Raw material: it depends on the supply and price of paddy and raw rice." },
      { text: "Contingent liabilities: it has liabilities that may have to be paid if certain events happen." },
      { text: "No anchor portion: with few institutional investors in the issue, the price has less institutional validation and may move more after listing." },
    ],
  },
  documents: {
    rhp: "https://www.shriramfood.com/wp-content/uploads/2026/12/Shriram-Food-Industry-Limited-RHP.pdf",
    abridgedProspectus: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Shriram%20Food%20Industry%20Limited%20%20-%20AP_p.pdf",
  },
  sources: [
    { label: "Abridged prospectus of the RHP dated 19 Dec 2026 (SEBI website)", url: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Shriram%20Food%20Industry%20Limited%20%20-%20AP_p.pdf", kind: "official" },
    { label: "Red herring prospectus dated 19 Dec 2026 (company website)", url: "https://www.shriramfood.com/wp-content/uploads/2026/12/Shriram-Food-Industry-Limited-RHP.pdf", kind: "official" },
    { label: "Price band ₹52–57, lot of 260 shares, employee discount, and allotment, refund, credit and listing dates (Transique Advisors)", url: "https://www.transiqueadvisors.com/ipo-benchmarking/shriram-food-industry-ipo/", kind: "secondary" },
    { label: "Price band, lot size and listing date cross-check (Companies History)", url: "https://www.companieshistory.com/three-indian-mainboard-ipos-worth-rs-1014-crore-open-for-bids-on-december-28", kind: "secondary" },
  ],
  verifiedOn: "2026-12-30",
  published: true,
};
