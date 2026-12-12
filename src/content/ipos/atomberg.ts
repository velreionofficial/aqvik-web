import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the abridged prospectus, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 13 Dec 2026 against the ABRIDGED PROSPECTUS filed with SEBI with the RED HERRING
 * PROSPECTUS dated 6 Dec 2026 (official):
 *   - Face value ₹10; fresh issue up to ₹4,250.00 million; offer for sale of up to 7,12,25,656 shares;
 *     anchor 10 Dec, bid/offer 11–15 Dec 2026; BRLMs ICICI Securities, Avendus Capital, IIFL Capital;
 *     registrar MUFG Intime
 *   - Objects of the fresh issue (₹ million): 900.00 repay/prepay borrowings, 1,300.00 brand awareness
 *     and performance marketing, 1,000.00 research and development, GCP [●] capped at 25%
 *   - Restated consolidated financial information (₹ million): RHP p. 352; summary in the abridged
 *     prospectus, which does not give total assets. The six months to 30 Sep 2025 are left out so
 *     there is one stub period, as on the other IPO pages.
 *   - Risk factors: the first five in the abridged prospectus's order; section begins RHP p. 27
 *   - Category split: "Offer Structure", RHP p. 517. The company reported losses in the last three
 *     full years, so the issue is under Regulation 6(2) of the SEBI ICDR Regulations, which sets the
 *     75% / 15% / 10% split below.
 * Price band ₹120–127 and bid lot 118 are quoted from the company's price band press release ("minimum
 * price of ₹ 120 per Equity Share", "Bids can be made for a minimum of 118 Equity Shares"), cross-checked
 * against several market sites. Fresh shares: ₹425 crore ÷ ₹127 = 3,34,64,566.9; market sites print
 * 3,34,64,567, used here, plus the OFS of 7,12,25,656 = 10,46,90,223 shares.
 * Dates after closing are tentative.
 */
export const atomberg: Ipo = {
  slug: "atomberg-technologies",
  company: "Atomberg Technologies Ltd.",
  about: "R&D-led maker of consumer appliances (fans, kitchen appliances, smart locks) sold under the Atomberg brand; a subsidiary also supplies motors and components to businesses. Registered office in Mumbai.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 10_00,
  priceBand: { low: 120_00, high: 127_00 },
  lotSize: 118,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 10_46_90_223,
    totalAmount: mn(4_250) + 7_12_25_656 * 127_00,
    freshAmount: mn(4_250),
    offerForSaleAmount: 7_12_25_656 * 127_00,
  },
  reservations: [
    { category: "Qualified institutional buyers (QIB)", share: "Not less than 75% of the net offer (Regulation 6(2))" },
    { category: "Non-institutional investors (NII / HNI)", share: "Not more than 15% of the net offer" },
    { category: "Retail individual investors", share: "Not more than 10% of the net offer" },
  ],
  specialQuotas: [
    "Fresh issue of ₹425 crore goes to the company; the offer for sale of 7,12,25,656 shares goes to the selling shareholders, not the company (abridged prospectus)",
    "Retail is capped at 10% here (not 35%) because the company made losses in its last three full years (Regulation 6(2))",
    "Anchor investors bid on 10 Dec 2026. Any employee portion and discount are set out in \"Offer Structure\", RHP p. 517",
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
  leadManagers: ["ICICI Securities Ltd.", "Avendus Capital Pvt. Ltd.", "IIFL Capital Services Ltd."],
  objects: [
    "₹90.00 crore (₹900.00 million) to repay or prepay some borrowings",
    "₹130.00 crore (₹1,300.00 million) for brand awareness and performance marketing",
    "₹100.00 crore (₹1,000.00 million) for research and development",
    "General corporate purposes: the amount will be fixed after the issue price is set, and cannot be more than 25% of the gross proceeds",
  ],
  financials: {
    basis: "restated consolidated",
    rhpUnit: "₹ million",
    rhpPages: "352 onwards (summary in the abridged prospectus)",
    periods: [
      { label: "FY 2024", endsOn: "2024-03-31", months: 12, revenue: mn(7_969.76), profitAfterTax: mn(-1_990.80), netWorth: mn(2_014.43), totalBorrowings: mn(1_595.99) },
      { label: "FY 2025", endsOn: "2025-03-31", months: 12, revenue: mn(9_595.12), profitAfterTax: mn(-1_174.05), netWorth: mn(1_079.14), totalBorrowings: mn(1_763.13) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(12_937.67), profitAfterTax: mn(-1_488.81), netWorth: mn(2_220.37), totalBorrowings: mn(2_575.28) },
      { label: "H1 FY 2027", endsOn: "2026-09-30", months: 6, revenue: mn(9_636.10), profitAfterTax: mn(158.96), netWorth: mn(2_714.83), totalBorrowings: mn(3_580.58) },
    ],
  },
  riskFactors: {
    section: { fromPage: 27 },
    listedIn: "the abridged prospectus filed with the RHP dated 6 Dec 2026",
    items: [
      { text: "Home Appliances: most revenue comes from this segment, so lower demand or a shift to other technologies could hurt results." },
      { text: "Losses: the company has not been profitable for any full year since it was set up, has negative retained earnings, and had negative operating cash flow in some periods." },
      { text: "Technology: its products rely on its own technology, and falling behind competitors could hurt the business." },
      { text: "Kitchen Appliances: the expansion into this category may not win customers or may not be managed well." },
      { text: "Location: manufacturing and R&D are concentrated around Pune, so a disruption there could affect the business." },
    ],
  },
  documents: {
    rhp: "https://www.icicisecurities.com/console/uploads/actual/ATOMBERG-TECHNOLOGIES-LIMITED---RED-HERRING-PROSPECTUS_1796587081_83.pdf",
    abridgedProspectus: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Atomberg%20Technologies%20Limited-p_p.pdf",
  },
  sources: [
    { label: "Abridged prospectus with the RHP dated 6 Dec 2026 (SEBI website)", url: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Atomberg%20Technologies%20Limited-p_p.pdf", kind: "official" },
    { label: "Red herring prospectus dated 6 Dec 2026 (ICICI Securities, lead manager)", url: "https://www.icicisecurities.com/console/uploads/actual/ATOMBERG-TECHNOLOGIES-LIMITED---RED-HERRING-PROSPECTUS_1796587081_83.pdf", kind: "official" },
    { label: "Price band ₹120–127 and lot of 118 shares, company press release as published (IndianWeb2)", url: "https://www.indianweb2.com/2026/12/atomberg-technologies-limiteds-ipo-to.html", kind: "secondary" },
    { label: "Fresh issue of 3,34,64,567 shares; total 10,46,90,223 (Univest)", url: "https://univest.in/blogs/atomberg-technologies-initial-public-offering-review", kind: "secondary" },
    { label: "Allotment, refund, credit and listing dates (Alice Blue)", url: "https://aliceblueonline.com/news/atomberg-technologies-ltd-ipo-review-price-band,-dates,-lot-size,-financials-and-risks", kind: "secondary" },
  ],
  verifiedOn: "2026-12-13",
  published: true,
};
