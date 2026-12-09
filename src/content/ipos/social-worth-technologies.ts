import type { Ipo } from "../../lib/ipo/model.ts";

/** ₹ million, as printed in the abridged prospectus, to paise. */
const mn = (x: number) => Math.round(x * 10_00_00_000);

/**
 * Checked on 9 Dec 2026 against the ABRIDGED PROSPECTUS filed with SEBI with the RED HERRING
 * PROSPECTUS dated 4 Dec 2026 (official):
 *   - Face value ₹5; fresh issue up to ₹7,500 million; offer for sale up to 3,73,40,400 shares by ten
 *     investor shareholders; anchor 9 Dec, bid/offer 10–14 Dec 2026; BRLMs Kotak Mahindra Capital,
 *     Axis Capital, DAM Capital, JM Financial; registrar MUFG Intime
 *   - Objects (₹ million): 5,626 into the material subsidiary EarlySalary Services Pvt. Ltd. (ESPL) for
 *     its capital base; GCP [●] capped at 25%
 *   - Restated consolidated financial information (₹ million): RHP p. 307; summary in the abridged
 *     prospectus, which does not give total assets
 *   - Risk factors: the first five in the abridged prospectus's order; section begins RHP p. 24
 * Price band ₹170–179 and bid lot 83 are from the price band announcement as reported by the secondary
 * sources below. Share count: ₹750 crore ÷ ₹179 rounded down (4,18,99,441) + OFS 3,73,40,400 =
 * 7,92,39,841, AQVIK's arithmetic; ₹1,418.39 crore at the upper band. The QIB / NII / retail split is
 * not in the abridged prospectus and is left to the RHP's "Offer Structure".
 */
export const socialWorthTechnologies: Ipo = {
  slug: "social-worth-technologies",
  company: "Social Worth Technologies Ltd. (Fibe)",
  about: "Digital consumer lender that gives personal loans and purpose-linked loans through its app and partners, without physical branches. Lending is done by its NBFC subsidiary EarlySalary Services Pvt. Ltd.",
  board: "mainboard",
  exchanges: ["NSE", "BSE"],
  issueType: "book-built",
  faceValue: 5_00,
  priceBand: { low: 170_00, high: 179_00 },
  lotSize: 83,
  retailLots: { min: 1, max: 13 },
  issueSize: {
    totalShares: 7_92_39_841,
    totalAmount: mn(7_500) + 3_73_40_400 * 179_00,
    freshAmount: mn(7_500),
    offerForSaleAmount: 3_73_40_400 * 179_00,
  },
  reservations: [
    { category: "QIB, NII and retail portions", share: "As set out in \"Offer Structure\" in the RHP (not stated in the abridged prospectus)" },
  ],
  specialQuotas: [
    "Offer for sale of up to 3,73,40,400 shares by investor shareholders, the largest being The Rise Fund III SF (1,17,13,600 shares), Norwest Capital (67,38,400) and Eight Roads Ventures India III (65,56,000) (abridged prospectus)",
    "Anchor investors bid on 9 Dec 2026",
  ],
  timeline: {
    open: "2026-12-10",
    close: "2026-12-14",
    allotment: "2026-12-15",
    listing: "2026-12-17",
  },
  registrar: { name: "MUFG Intime India Pvt. Ltd. (formerly Link Intime)", allotmentStatusUrl: "https://www.bseindia.com/investors/appli_check.aspx" },
  leadManagers: ["Kotak Mahindra Capital Co. Ltd.", "Axis Capital Ltd.", "DAM Capital Advisors Ltd.", "JM Financial Ltd."],
  objects: [
    "₹562.60 crore (₹5,626 million) to invest in its NBFC subsidiary EarlySalary Services Pvt. Ltd. to add to that company's capital base",
    "General corporate purposes: the amount will be fixed after the issue price is set, and cannot be more than 25% of the gross proceeds",
    "The offer for sale money goes to the selling shareholders, not to the company",
  ],
  financials: {
    basis: "restated consolidated",
    rhpUnit: "₹ million",
    rhpPages: "307 onwards (summary in the abridged prospectus)",
    periods: [
      { label: "FY 2024", endsOn: "2024-03-31", months: 12, revenue: mn(7_718.63), profitAfterTax: mn(1_012.48), netWorth: mn(10_383.64), totalBorrowings: mn(14_344.46) },
      { label: "FY 2025", endsOn: "2025-03-31", months: 12, revenue: mn(12_089.40), profitAfterTax: mn(1_137.32), netWorth: mn(17_059.57), totalBorrowings: mn(18_727.47) },
      { label: "FY 2026", endsOn: "2026-03-31", months: 12, revenue: mn(15_845.48), profitAfterTax: mn(2_908.25), netWorth: mn(21_858.11), totalBorrowings: mn(35_533.70) },
      { label: "H1 FY 2027", endsOn: "2026-09-30", months: 6, revenue: mn(11_015.39), profitAfterTax: mn(2_245.89), netWorth: mn(25_239.85), totalBorrowings: mn(42_581.18) },
    ],
  },
  riskFactors: {
    section: { fromPage: 24 },
    listedIn: "the abridged prospectus",
    items: [
      { text: "Loan quality: results depend on its loan book, and nearly all its loans are unsecured, so weaker repayments would hurt results." },
      { text: "Subsidiary and funding: the business depends on its lending subsidiary and on that subsidiary being able to keep raising funds." },
      { text: "Getting customers: it relies on third-party digital channels, marketing platforms and partners to find customers at a reasonable cost." },
      { text: "Products: running and growing several unsecured loan products at the same time may prove difficult." },
      { text: "Regulation: lending depends on the subsidiary's NBFC registration; findings from RBI inspections could lead to penalties or, at worst, cancellation." },
    ],
  },
  documents: {
    rhp: "https://www.sebi.gov.in/sebi_data/attachdocs/dec-2026/1796704805689.pdf",
    abridgedProspectus: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/SOCIAL%20WORTH%20TECHNOLOGIES%20LIMITED-p_p.pdf",
  },
  sources: [
    { label: "Abridged prospectus with the RHP dated 4 Dec 2026 (SEBI website)", url: "https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/SOCIAL%20WORTH%20TECHNOLOGIES%20LIMITED-p_p.pdf", kind: "official" },
    { label: "RHP and abridged prospectus filing (SEBI website)", url: "https://www.sebi.gov.in/filings/public-issues/dec-2026/social-worth-technologies-limited-rhp_106126.html", kind: "official" },
    { label: "Price band ₹170–179 and issue size (Inc42)", url: "https://inc42.com/buzz/fibe-sets-%E2%82%B9170-%E2%82%B9179-ipo-price-band-eyes-%E2%82%B96800-cr-valuation/", kind: "secondary" },
    { label: "Lot of 83 shares, allotment and listing dates (BlinkX IPO page)", url: "https://blinkx.in/ipo/social-worth-technologies-ltd", kind: "secondary" },
  ],
  verifiedOn: "2026-12-09",
  published: true,
};
