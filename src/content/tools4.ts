import type { ToolCopyWithNote } from "@/content/tools";

/**
 * Copy for the fourth set of tools: in-hand salary, EPF, NPS, Atal Pension
 * Yojana and profit margin. The rules quoted here were checked against
 * official sources on 24 Dec 2026; update them when the law or a rate changes.
 *
 * - PF wage ceiling of ₹25,000 from 17 Sep 2026: PIB release of 16 Sep 2026,
 *   notification S.O. 5109(E), and EPFO's FAQ on the revision (its table gives
 *   ₹3,000 / ₹2,083 / ₹917 on ₹25,000).
 * - EPF interest of 8.25% for 2025-26: PIB release of 2 Mar 2026 (239th CBT
 *   meeting). How interest is credited: para 60 of the EPF Scheme.
 * - NPS exits: PFRDA press release of 19 Dec 2025 on the (Exits and
 *   Withdrawals under the NPS) (Amendment) Regulations, 2025.
 * - APY: PFRDA's scheme page (eligibility), the Department of Financial
 *   Services FAQ (late payment, exit, death, change of pension) and the
 *   scheme's contribution chart.
 */

export const salaryTool: ToolCopyWithNote = {
  slug: "salary-calculator",
  name: "In-Hand Salary Calculator",
  cardLine: "Your monthly in-hand pay from your CTC, after PF, professional tax and income tax for 2026-27.",
  title: "In-Hand Salary Calculator 2026-27 — CTC to Take-Home Pay | AQVIK",
  description:
    "Work out your monthly in-hand salary from your CTC for tax year 2026-27: PF with the ₹25,000 wage ceiling, gratuity, professional tax and income tax under the new or the old regime.",
  h1: "In-hand salary calculator",
  intro:
    "Enter your yearly CTC and how your pay is set up. See what reaches your bank account each month after PF, professional tax and income tax, for tax year 2026-27 (1 April 2026 to 31 March 2027).",
  how: [
    "Gross salary = CTC − your employer's PF share − gratuity, when these are counted inside your CTC. Your employer pays them for you, not to you.",
    "PF: you and your employer each pay 12% of basic pay plus DA. From 17 September 2026 the PF wage ceiling is ₹25,000 a month. Above it, an employer may limit PF to 12% of ₹25,000, which is ₹3,000 from each side.",
    "Gratuity is taken as 15 days of basic pay for each year: a month's basic pay × 15 ÷ 26, about 4.81% of the year's basic pay.",
    "Professional tax is set by your State. The Constitution limits it to ₹2,500 a year, so the tool stops there.",
    "Income tax is worked out as in our old vs new regime calculator, for a resident employee below 60. New regime: ₹75,000 standard deduction, and no tax when taxable income is ₹12 lakh or less. Old regime: ₹50,000 standard deduction, your own PF and other 80C savings up to ₹1.5 lakh together, the HRA exemption, professional tax and the other deductions you enter.",
    "In-hand pay for a month = (gross salary − variable pay) ÷ 12 − your PF − professional tax − income tax on the fixed pay ÷ 12. The extra tax that variable pay causes is taken from the variable pay.",
    "The tax is spread evenly over 12 months. Your employer may deduct more or less in a month, depending on what you declare and when.",
  ],
  faqs: [
    {
      question: "Why is my in-hand salary less than CTC ÷ 12?",
      answer:
        "CTC is what you cost your employer in a year. It usually counts the employer's PF share and gratuity, and sometimes insurance or a bonus that is not paid every month. From what is left, your own PF, professional tax and income tax are deducted before the salary reaches your account.",
    },
    {
      question: "What changed when the PF wage ceiling went up to ₹25,000?",
      answer:
        "From 17 September 2026 the ceiling rose from ₹15,000 to ₹25,000 a month. In an establishment covered by PF, employees whose basic pay plus DA is ₹25,000 or less must now be members. Where an employer limits PF to the ceiling, the most that is deducted went from ₹1,800 to ₹3,000 a month, so in-hand pay is lower by up to ₹1,200 and the PF balance grows faster.",
    },
    {
      question: "Should I pick the new or the old regime?",
      answer:
        "The one that costs you less tax. The result shows the tax under both for the pay you enter. The new regime is the default. The old one helps only when your deductions and HRA exemption are large. Use the old vs new regime tax calculator for a fuller comparison, and confirm your case with a chartered accountant.",
    },
    {
      question: "My basic pay is less than half of my CTC. Does that matter?",
      answer:
        "It can. Under the wage code, if your allowances add up to more than half of your total pay, the extra counts as wages. PF and gratuity may then be worked out on a higher figure than your basic pay, and your in-hand pay would be a little lower than shown here. Ask your employer which wage figure it uses.",
    },
    {
      question: "What does this calculator leave out?",
      answer:
        "ESI (0.75% of gross pay, where the employer is covered and gross pay is ₹21,000 a month or less), labour welfare fund, your employer's NPS contribution, meal cards and other perquisites, insurance premiums counted in CTC, and recoveries such as loans or notice pay. It also takes it that you work the full year. If any of these apply, your payslip will differ.",
    },
  ],
  note: "An estimate for a resident employee below 60 who works the full year. PF rules and income tax for tax year 2026-27 were checked on 24 December 2026. Your payslip is what counts.",
};

export const epfTool: ToolCopyWithNote = {
  slug: "epf-calculator",
  name: "EPF Calculator",
  cardLine: "What your PF balance may grow to by retirement, with the new ₹25,000 wage ceiling.",
  title: "EPF Calculator 2026 — PF Balance at Retirement, ₹25,000 Ceiling | AQVIK",
  description:
    "Estimate your EPF (PF) balance at retirement from your basic pay, yearly raise and the interest rate. Shows your share, your employer's share and the part that goes to pension (EPS) under the ₹25,000 wage ceiling.",
  h1: "EPF calculator",
  intro:
    "Enter your monthly basic pay plus DA, your age and the PF you already have. See what your EPF balance may grow to by retirement, and how much of it comes from you, your employer and interest.",
  how: [
    "You pay 12% of basic pay plus DA into EPF. Your employer also pays 12%: 8.33% of your pay up to the wage ceiling goes to the Employees' Pension Scheme (EPS), and the rest goes to your EPF account.",
    "The wage ceiling is ₹25,000 a month from 17 September 2026 (it was ₹15,000). So at most ₹2,083 a month goes to EPS. On pay of ₹25,000, you pay ₹3,000 and your employer's ₹3,000 is split into ₹2,083 for EPS and ₹917 for EPF.",
    "Each share is a whole rupee. The employer's EPF share is his 12% minus the EPS part.",
    "Interest is worked out every month on the balance at the start of the month, at one twelfth of the yearly rate, and added to the account once, at the end of the financial year. A contribution starts earning from the month after it is credited.",
    "Basic pay rises once a year by the percentage you enter, and a voluntary contribution rises with it. The interest rate you enter and the ₹25,000 ceiling are used for every year.",
    "EPF earned 8.25% for 2025-26. The rate is declared afresh for each year and can go up or down.",
  ],
  faqs: [
    {
      question: "What is the ₹25,000 wage ceiling?",
      answer:
        "It is the monthly pay up to which PF is compulsory. The Government raised it from ₹15,000 to ₹25,000 from 17 September 2026. If your basic pay plus DA is ₹25,000 or less and your employer is covered by PF, you must be a member. If you earn more, PF may be limited to 12% of ₹25,000; many employers contribute on the full basic pay instead. Your payslip shows which applies to you.",
    },
    {
      question: "Why is my employer's share smaller than mine in the passbook?",
      answer:
        "Because 8.33% of your pay, up to ₹2,083 a month, goes from your employer's share to the pension scheme (EPS). That part does not earn interest in your EPF account. It counts towards a monthly pension from EPFO, under that scheme's own rules.",
    },
    {
      question: "Am I in the pension scheme (EPS)?",
      answer:
        "Usually yes if your PF wages were within the ceiling when you joined, or were ₹25,000 or less on 17 September 2026. If you joined on pay above the ceiling, you are normally not an EPS member, and your employer's whole 12% goes to EPF. Your PF passbook has a pension column if you are a member.",
    },
    {
      question: "What is a voluntary contribution (VPF)?",
      answer:
        "Anything you choose to pay into EPF above your own 12%. It earns the same interest as the rest of your EPF. Your employer does not match it.",
    },
    {
      question: "Will the rate stay at 8.25%?",
      answer:
        "Nobody can say. The rate is declared for one year at a time. It was 8.1% for 2021-22, 8.15% for 2022-23 and 8.25% for each of the three years after that. Try a lower rate to see a cautious figure.",
    },
    {
      question: "Is EPF interest taxed?",
      answer:
        "Interest on your own contributions is tax-free up to contributions of ₹2.5 lakh in a year; interest on what you put in above that is taxed as your income. Money taken out before five years of continuous service can also be taxed. This tool shows the balance before any tax.",
    },
  ],
  note: "An estimate. EPFO's records are what count, so check your PF passbook. It leaves out withdrawals, months without pay and any later change in the wage ceiling. Rules were checked on 24 December 2026.",
};

export const npsTool: ToolCopyWithNote = {
  slug: "nps-calculator",
  name: "NPS Calculator",
  cardLine: "What your NPS savings may grow to, and the lump sum and monthly pension under the current exit rules.",
  title: "NPS Calculator 2026 — Corpus, 80% Lump Sum & Monthly Pension | AQVIK",
  description:
    "Estimate your National Pension System (NPS) corpus at retirement, the lump sum you can take and the monthly pension from the rest, under the exit rules in force since December 2025.",
  h1: "NPS calculator",
  intro:
    "Enter your monthly NPS contribution, your age and a return you want to assume. See the corpus when you exit, how much you can take as a lump sum, and the monthly pension the rest may buy.",
  how: [
    "Each contribution goes in at the start of a month, and the balance grows every month by one twelfth of the yearly return you enter. With a step-up, the monthly amount rises once every 12 months.",
    "At exit, the share you choose buys an annuity and the rest is your lump sum. Monthly pension = annuity amount × annuity rate ÷ 12. A real annuity also depends on your age, the option you pick and the insurer.",
    "Exit rules since December 2025: a non-government subscriber must use at least 20% of the corpus for an annuity and can take up to 80% as a lump sum. A government subscriber must use at least 40% and can take up to 60%.",
    "Small corpus: if it is ₹8 lakh or less, all of it can be taken out. Above ₹8 lakh and up to ₹12 lakh, another choice is up to ₹6 lakh as a lump sum, with the rest paid in instalments over at least six years or used for an annuity.",
    "The return and the annuity rate are your assumptions. NPS is market-linked, so the real return changes every year and can be negative.",
  ],
  faqs: [
    {
      question: "How much of my NPS can I take as a lump sum?",
      answer:
        "At normal exit, up to 80% if you are a non-government subscriber: an employee of a private company, a self-employed person or any citizen who joined on their own. Up to 60% if you are a government subscriber. The rest buys an annuity that pays a pension. If the corpus is ₹8 lakh or less, you can take all of it.",
    },
    {
      question: "Is the lump sum tax-free?",
      answer:
        "Tax law exempts a lump sum of up to 60% of the corpus. The exit rules now allow up to 80%, but the exemption was not raised with it, so the part above 60% is not covered by that exemption. The pension from the annuity is taxed as income in the year you receive it. Check your own case with a tax adviser.",
    },
    {
      question: "When can I exit NPS?",
      answer:
        "Normal exit is at 60 or at retirement. A subscriber under the All Citizen model can also exit normally after 15 years in NPS. You can stay invested up to 85. Leaving earlier is a premature exit: at least 80% of the corpus must then buy an annuity, unless the corpus is ₹5 lakh or less.",
    },
    {
      question: "What return should I assume?",
      answer:
        "It is your assumption, not a promise. NPS money is invested in shares, company bonds and government securities, in the mix you or the scheme choose, so the return differs from person to person and from year to year. Try a low, a middle and a high rate to see the range.",
    },
    {
      question: "What annuity rate should I use?",
      answer:
        "An annuity rate is the yearly pension an insurer pays for each ₹100 you hand over. It is fixed when you buy the annuity and depends on your age and the option you choose, such as whether the purchase price goes back to your family. Ask the annuity providers for their current rates; the figure filled in here is only an example.",
    },
  ],
  note: "An estimate that depends on the return and the annuity rate you assume. Exit rules were checked on 24 December 2026 against PFRDA's announcement of 19 December 2025. It covers a Tier I account at normal exit, before tax and charges.",
};

export const apyTool: ToolCopyWithNote = {
  slug: "apy-calculator",
  name: "Atal Pension Yojana Calculator",
  cardLine: "The monthly contribution for a guaranteed pension of ₹1,000 to ₹5,000, by the age you join.",
  title: "Atal Pension Yojana (APY) Calculator — Contribution Chart by Age | AQVIK",
  description:
    "See the monthly Atal Pension Yojana (APY) contribution for a guaranteed pension of ₹1,000 to ₹5,000 from the age you join, the total you pay until 60, and the corpus returned to your nominee.",
  h1: "Atal Pension Yojana calculator",
  intro:
    "Choose the age at which you join and the monthly pension you want from 60. See the monthly contribution from the scheme's chart, how many years you pay, and the total you will have paid.",
  how: [
    "The contribution comes straight from the chart published for the scheme. It depends only on your age when you join and the pension you choose, and you pay it until you turn 60.",
    "Total paid = monthly contribution × 12 × the years until 60. It leaves out interest charged on late payments.",
    "From 60 you get the pension for life, guaranteed by the Central Government. After you, your spouse gets the same pension. After both, the money built up by 60 goes to your nominee; the chart shows it as ₹1.7 lakh for each ₹1,000 of monthly pension.",
    "You can also pay every three or six months. Those amounts are in the scheme's chart at your bank or post office and are not shown here.",
  ],
  faqs: [
    {
      question: "Who can join Atal Pension Yojana?",
      answer:
        "An Indian citizen aged 18 to 40 with a savings account in a bank or post office. From 1 October 2022, a person who is or has been an income-tax payer cannot join. A person can have only one APY account.",
    },
    {
      question: "How do I join?",
      answer:
        "Through the bank or post office where you have a savings account: fill in the APY form there, or join online if your bank offers it. The contribution is then taken from the account automatically.",
    },
    {
      question: "What if I miss a payment?",
      answer:
        "The bank takes the missed contribution later with overdue interest: ₹1 a month for every ₹100, or part of ₹100, of each delayed monthly contribution. If payments stop altogether, account charges keep being deducted until the balance is used up.",
    },
    {
      question: "Can I change the pension amount later?",
      answer:
        "Yes. Once in a financial year you can move to a higher or a lower pension, and the contribution is reworked for the new amount.",
    },
    {
      question: "Can I leave before 60?",
      answer:
        "Yes. On a voluntary exit you get back what you paid in, with the income it actually earned, after the account charges are deducted.",
    },
    {
      question: "What happens if the subscriber dies before 60?",
      answer:
        "The spouse can keep the account going in their own name until the date the subscriber would have turned 60, and then receive the pension. Or the spouse or nominee can take the money built up so far.",
    },
  ],
  note: "Contributions were checked on 24 December 2026 against the scheme's published chart. Your bank or post office confirms the exact amount when you join.",
};

export const marginTool: ToolCopyWithNote = {
  slug: "profit-margin-calculator",
  name: "Profit Margin & Markup Calculator",
  cardLine: "Your profit, margin and markup on a sale, or the price to charge for the margin you want.",
  title: "Profit Margin & Markup Calculator — Selling Price for Your Margin | AQVIK",
  description:
    "Work out profit, margin % and markup % from your cost and selling price, or find the selling price that gives the margin or markup you want. For shops, traders and small businesses.",
  h1: "Profit margin and markup calculator",
  intro:
    "Enter what an item costs you and what you sell it for, to see your profit, margin and markup. Or enter the margin or markup you want, and see the price to charge.",
  how: [
    "Profit = selling price − cost.",
    "Margin = profit ÷ selling price × 100. It is the part of every ₹100 of sales that you keep.",
    "Markup = profit ÷ cost × 100. It is what you add on top of every ₹100 of cost.",
    "Price for a margin = cost ÷ (1 − margin ÷ 100). Price for a markup = cost × (1 + markup ÷ 100).",
    "The margin is also the biggest discount you can give on the selling price without selling below cost.",
    "Amounts are rounded to the paisa and percentages to two decimals. Price with GST = price × (1 + GST rate ÷ 100).",
  ],
  faqs: [
    {
      question: "What is the difference between margin and markup?",
      answer:
        "Both use the same profit but compare it with different things. Buy for ₹80 and sell for ₹100: the profit is ₹20. That is a markup of 25% (₹20 on the cost of ₹80) and a margin of 20% (₹20 out of the price of ₹100). When there is a profit, the markup is always the bigger number.",
    },
    {
      question: "If I add 20% and then give a 20% discount, do I break even?",
      answer:
        "No. ₹100 plus 20% is ₹120, and 20% off ₹120 is ₹96, so you lose ₹4. The discount is taken on the higher price. After a 20% markup, the discount can be at most 16.67%, which is the margin.",
    },
    {
      question: "Should I enter prices with or without GST?",
      answer:
        "Use the same basis for both. If you are GST-registered and claim input tax credit, enter the cost and the selling price without GST, because the tax is neither your cost nor your income. If you are not registered, or cannot claim the credit, the GST you paid on the purchase is part of your cost.",
    },
    {
      question: "What should I count as cost?",
      answer:
        "Everything you spend to have the item ready to sell: the purchase price, freight, loading, packing and any commission on the sale. Rent, wages and electricity are not in this sum, so the profit shown is before those running costs.",
    },
  ],
  note: "A sum on the numbers you enter. It does not include rent, wages, wastage or the income tax on your business.",
};
