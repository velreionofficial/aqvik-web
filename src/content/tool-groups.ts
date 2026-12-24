import { billMakerTool, quotationTool } from "@/content/bill-tools";
import { billOfSupplyTool, deliveryChallanTool, noteTool, rentReceiptTool } from "@/content/gst-docs";
import { byajTool } from "@/content/byaj";
import { flatRateTool, goalTool } from "@/content/flat-goal";
import { gstInvoiceTool } from "@/content/gst-invoice";
import { inflationTool } from "@/content/inflation";
import { ipoCalculatorTool } from "@/content/ipo";
import { ratioTool } from "@/content/ratio-analyzer";
import { gratuityTool, hraTool } from "@/content/salary";
import { statementTool } from "@/content/statement-analyzer";
import { gstRatesTool, incomeTaxTool } from "@/content/tax";
import { creditCardTool, emiTool, fdTool, gstCalcTool, prepaymentTool, rdTool, sipTool, swpTool } from "@/content/tools";
import { cagrTool, loanEligibilityTool, lumpsumTool, ppfTool, ssyTool, stockAverageTool } from "@/content/tools3";
import { apyTool, epfTool, marginTool, npsTool, salaryTool } from "@/content/tools4";

/**
 * Every free tool, in the groups shown on /tools. The same list decides the
 * breadcrumb and the "Related tools" on each tool page, so adding a tool here
 * is enough for it to appear everywhere.
 */

type ToolMeta = { slug: string; name: string; cardLine: string };

export type ToolEntry = ToolMeta & {
  /** Card button text. */
  action: string;
  /** Extra search words, including common Hindi and Hinglish terms. */
  keywords: string;
  /** The tool most like this one, from any group; listed first in related tools. */
  closest?: string;
};

export type ToolGroup = {
  id: string;
  /** The group's own page: /tools/<slug>. */
  slug: string;
  title: string;
  description: string;
  /** Group page SEO title and description. */
  metaTitle: string;
  metaDescription: string;
  tools: readonly ToolEntry[];
  /** Tools from other groups used when this group has too few related tools. */
  fallback: readonly string[];
};

const entry = (tool: ToolMeta, action: string, keywords: string, closest?: string): ToolEntry => ({
  slug: tool.slug,
  name: tool.name,
  cardLine: tool.cardLine,
  action,
  keywords,
  ...(closest ? { closest } : {}),
});

export const toolGroups: readonly ToolGroup[] = [
  {
    id: "spending",
    slug: "spending-and-statements",
    title: "Spending & statements",
    description: "See where your money actually went, from your own bank or UPI statement.",
    metaTitle: "Bank Statement Analyzer — See Where Your Money Went | AQVIK",
    metaDescription:
      "Open your bank or UPI statement and see spending by category, top payees and monthly auto-debits. The file is read in your browser and never uploaded.",
    tools: [
      entry(statementTool, "Open analyzer", "bank statement analyzer upi phonepe gpay paytm pdf csv excel spending kharcha kahan gaya expense tracker auto debit subscription"),
    ],
    fallback: ["inflation-calculator", "goal-planner"],
  },
  {
    id: "loans",
    slug: "loans-and-credit",
    title: "Loans & credit",
    description: "EMIs, how much loan your income supports, prepayment, card debt, a loan's real rate, and byaj on udhaar between people.",
    metaTitle: "Loan & Credit Calculators — EMI, Eligibility, Byaj, Prepayment | AQVIK",
    metaDescription:
      "Free loan calculators: EMI with a schedule, home loan eligibility, prepayment savings, credit card minimum-due cost, the real rate behind a flat-rate loan, and byaj on udhaar in rupaye sainkda.",
    tools: [
      entry(emiTool, "Open calculator", "loan home car personal kist instalment interest byaj"),
      entry(loanEligibilityTool, "Open calculator", "home loan eligibility how much loan can i get kitna loan milega affordability salary income foir housing loan ghar makan", "emi-calculator"),
      entry(prepaymentTool, "Open calculator", "loan emi part payment foreclosure interest saved byaj kist"),
      entry(creditCardTool, "Open calculator", "credit card minimum due interest debt"),
      entry(byajTool, "Open calculator", "udhaar udhar byaj sood interest sainkda saikda rupaye sau karz loan friend family simple compound byaj par byaj hisaab"),
      entry(flatRateTool, "Open calculator", "flat rate reducing balance 0% emi no cost emi processing fee real interest apr byaj loan offer loan app instant loan 7 din short loan", "emi-calculator"),
    ],
    fallback: [],
  },
  {
    id: "savings",
    slug: "savings-and-investing",
    title: "Savings & investing",
    description: "Plan a goal, see how investing, deposits, PPF, Sukanya Samriddhi, NPS and Atal Pension Yojana work out, what inflation does, and read a company's accounts.",
    metaTitle: "Savings & Investment Calculators — SIP, PPF, NPS, APY, FD, CAGR | AQVIK",
    metaDescription:
      "Free goal planner, SIP, lumpsum, SWP, CAGR, FD, RD, PPF, Sukanya Samriddhi, NPS, Atal Pension Yojana, inflation, stock average and IPO calculators and a financial ratio analyzer. Everything runs in your browser.",
    tools: [
      entry(goalTool, "Open planner", "goal plan target sip needed child education wedding house retirement lakshya", "sip-calculator"),
      entry(sipTool, "Open calculator", "mutual fund investment returns step-up monthly", "lumpsum-calculator"),
      entry(lumpsumTool, "Open calculator", "lumpsum lump sum one time investment mutual fund returns ek baar nivesh future value", "sip-calculator"),
      entry(swpTool, "Open calculator", "withdrawal retirement pension corpus monthly income"),
      entry(cagrTool, "Open calculator", "cagr compound annual growth rate return per year absolute return salana growth xirr", "lumpsum-calculator"),
      entry(fdTool, "Open calculator", "fixed deposit bank interest maturity", "rd-calculator"),
      entry(rdTool, "Open calculator", "recurring deposit bank monthly saving interest", "fd-calculator"),
      entry(ppfTool, "Open calculator", "ppf public provident fund post office 7.1 15 years maturity tax free bachat", "ssy-calculator"),
      entry(ssyTool, "Open calculator", "ssy sukanya samriddhi yojana beti girl child post office 8.2 21 years maturity bachat", "ppf-calculator"),
      entry(npsTool, "Open calculator", "nps national pension system scheme retirement pension annuity lump sum 80% 60% tier 1 budhapa penshan", "epf-calculator"),
      entry(apyTool, "Open calculator", "apy atal pension yojana chart 5000 pension 60 saal penshan contribution age 18 40 bank post office sarkari yojana", "nps-calculator"),
      entry(inflationTool, "Open calculator", "inflation mehngai price rise future cost real return purchasing power value of money"),
      entry(stockAverageTool, "Open calculator", "stock average share price averaging average down buy price shares demat", "cagr-calculator"),
      entry(ipoCalculatorTool, "Open calculator", "ipo lot size price band minimum investment retail limit 2 lakh hni sni bni upi 5 lakh listing tax stcg share allotment"),
      entry(ratioTool, "Open analyzer", "ratio roe roce roa eps pe pb margin annual report balance sheet dupont company analysis"),
    ],
    fallback: [],
  },
  {
    id: "tax",
    slug: "income-tax-and-gst",
    title: "Tax & salary",
    description: "Your in-hand pay from your CTC, your PF balance, income tax under both regimes, the tax-free part of HRA, gratuity, and how GST rates changed in 2025.",
    metaTitle: "Salary, EPF, Income Tax, HRA & Gratuity Calculators | AQVIK",
    metaDescription:
      "Free in-hand salary, EPF, old vs new regime income tax and HRA exemption calculators for tax year 2026-27, a gratuity calculator, and a searchable list of GST rates before and after 22 September 2025.",
    tools: [
      entry(salaryTool, "Open calculator", "salary in hand take home ctc to inhand monthly payslip tankhwah pagar haath mein kitna pf professional tax deduction naukri offer letter", "income-tax-calculator"),
      entry(epfTool, "Open calculator", "epf pf provident fund eps pension 8.25 wage ceiling 25000 15000 vpf balance retirement passbook uan pf kitna milega", "salary-calculator"),
      entry(incomeTaxTool, "Open calculator", "income tax old regime new regime 2026-27 salary slab 80c rebate 87a standard deduction itr kar tax kitna", "hra-calculator"),
      entry(hraTool, "Open calculator", "hra house rent allowance exemption rent kiraya metro 50% 40% bengaluru hyderabad pune ahmedabad old regime salary", "rent-receipt"),
      entry(gratuityTool, "Open calculator", "gratuity 15/26 retirement resignation 5 years service basic da fixed term labour code naukri chhodne par"),
      entry(gstRatesTool, "Open list", "gst rate change 2025 new rate old rate 5% 18% 40% gst 2.0 22 september saman sasta mehnga"),
    ],
    fallback: ["gst-calculator", "rent-receipt"],
  },
  {
    id: "business",
    slug: "business-and-gst",
    title: "Business & GST",
    description: "Tax invoices, GST sums, profit margins and the other documents a GST-registered business issues.",
    metaTitle: "GST Tools for Business — Invoice, Bill of Supply, Challan, Notes | AQVIK",
    metaDescription:
      "Free GST tools: tax invoice generator, GST calculator, profit margin calculator, Bill of Supply, credit and debit notes, and delivery challan. PDFs made in your browser.",
    tools: [
      entry(gstInvoiceTool, "Open maker", "invoice bill tax invoice gst pdf excel business dukan"),
      entry(gstCalcTool, "Open calculator", "tax add remove inclusive exclusive cgst sgst igst"),
      entry(marginTool, "Open calculator", "profit margin markup selling price cost munafa nafa daam kitne mein beche dukan shop trader wholesale retail discount loss", "gst-calculator"),
      entry(billOfSupplyTool, "Open maker", "bill of supply composition dealer exempt gst bos bill"),
      entry(noteTool, "Open maker", "credit note debit note sales return discount gst correction wapsi"),
      entry(deliveryChallanTool, "Open maker", "delivery challan job work dc goods transport maal bhejna chalan"),
    ],
    fallback: [],
  },
  {
    id: "bills",
    slug: "bills-and-receipts",
    title: "Bills & receipts",
    description: "Simple bills, quotations and rent receipts, with no GST registration needed.",
    metaTitle: "Free Bill, Quotation & Rent Receipt Makers | AQVIK",
    metaDescription:
      "Make a simple bill or cash memo, a quotation with a valid-until date, or monthly rent receipts for HRA. Free PDFs, made in your browser.",
    tools: [
      entry(billMakerTool, "Open maker", "bill cash memo receipt invoice without gst no gst dukan shop kirana"),
      entry(quotationTool, "Open maker", "quotation estimate quote rate offer business"),
      entry(rentReceiptTool, "Open generator", "rent receipt hra house rent kiraya landlord makan malik tax"),
    ],
    fallback: ["gst-invoice-generator"],
  },
];

export function findGroup(id: string): ToolGroup {
  const group = toolGroups.find((g) => g.id === id);
  if (!group) throw new Error(`Unknown tool group: ${id}`);
  return group;
}

export function groupOf(slug: string): ToolGroup | undefined {
  return toolGroups.find((group) => group.tools.some((tool) => tool.slug === slug));
}

function findTool(slug: string): ToolEntry | undefined {
  for (const group of toolGroups) {
    const tool = group.tools.find((t) => t.slug === slug);
    if (tool) return tool;
  }
  return undefined;
}

/** Up to three other tools: the closest match first, then the same group, then the group's fallback. */
export function relatedTools(slug: string, limit = 3): ToolEntry[] {
  const group = groupOf(slug);
  if (!group) return [];
  const closest = group.tools.find((t) => t.slug === slug)?.closest;
  const first = closest ? findTool(closest) : undefined;
  const extra = group.fallback.map(findTool).filter((t): t is ToolEntry => t !== undefined);
  const seen = new Set<string>([slug]);
  return [...(first ? [first] : []), ...group.tools, ...extra]
    .filter((t) => (seen.has(t.slug) ? false : (seen.add(t.slug), true)))
    .slice(0, limit);
}

export const toolCount = toolGroups.reduce((n, g) => n + g.tools.length, 0);
