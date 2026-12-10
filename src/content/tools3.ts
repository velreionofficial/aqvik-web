import type { ToolCopyWithNote } from "@/content/tools";

/**
 * Copy for the third set of tools: lumpsum, CAGR, PPF, Sukanya Samriddhi,
 * stock average and home loan eligibility. Returns and rates are always the
 * user's own input. Scheme rules and rates here were checked against official
 * announcements on 10 Dec 2026; update them when the government changes them.
 */

export const lumpsumTool: ToolCopyWithNote = {
  slug: "lumpsum-calculator",
  name: "Lumpsum Calculator",
  cardLine: "What a one-time investment may grow to at a return you assume.",
  title: "Lumpsum Calculator — One-Time Investment Growth | AQVIK",
  description:
    "See what a one-time (lumpsum) investment may grow to over the years at a return you enter, with the gain and a year-by-year chart. Free, in your browser.",
  h1: "Lumpsum calculator",
  intro:
    "Enter a one-time investment, how many years you will leave it, and a yearly return you want to assume. See what it may grow to.",
  how: [
    "Value = amount × (1 + return ÷ 100)^years. Growth is added once a year, at the same rate every year.",
    "Gain = value − amount invested. Times grown = value ÷ amount.",
    "The sum is exact and rounded to the paisa only at the end. It is before any tax, exit load or other charges.",
  ],
  faqs: [
    {
      question: "What return should I assume?",
      answer:
        "It is your assumption, not a promise. Market-linked investments such as mutual funds do not grow at a fixed rate; some years are higher and some are negative. Try a low, a middle and a high rate to see the range.",
    },
    {
      question: "What is the difference between a lumpsum and a SIP?",
      answer:
        "A lumpsum is one investment made at once. A SIP puts in a fixed amount every month. This tool covers the one-time case; use the SIP calculator for monthly investing.",
    },
    {
      question: "Does the result include tax?",
      answer:
        "No. The result is before tax and charges. Tax depends on the kind of investment and how long you hold it.",
    },
  ],
  note: "The return is your assumption. Actual returns change from year to year and can be negative.",
};

export const cagrTool: ToolCopyWithNote = {
  slug: "cagr-calculator",
  name: "CAGR Calculator",
  cardLine: "The steady yearly growth rate between a starting value and an ending value.",
  title: "CAGR Calculator — Compound Annual Growth Rate | AQVIK",
  description:
    "Find the compound annual growth rate (CAGR) between a starting and an ending value over a year or more, with the absolute return and the gain or loss.",
  h1: "CAGR calculator",
  intro:
    "Enter what something was worth at the start, what it is worth at the end, and the time in between. See the steady yearly rate that links the two.",
  how: [
    "CAGR = (ending value ÷ starting value)^(1 ÷ years) − 1, shown as a percentage. Months count as part of a year, so 18 months is 1.5 years.",
    "Absolute return = (ending value − starting value) ÷ starting value × 100. It ignores how long the growth took.",
    "CAGR is a smoothed rate: the one steady rate that would give the same result. The real path between the two values can rise and fall.",
    "Rates are rounded to two decimals.",
  ],
  faqs: [
    {
      question: "What is CAGR in simple words?",
      answer:
        "It is the single yearly growth rate that would take the starting value to the ending value over the period, if growth were the same every year. ₹1 lakh becoming ₹2 lakh in 5 years is a CAGR of 14.87%, although the absolute return is 100%.",
    },
    {
      question: "Why not just use absolute return?",
      answer:
        "Absolute return does not consider time. A 50% gain in 2 years and a 50% gain in 10 years look the same, but the yearly rates are about 22.47% and 4.14%.",
    },
    {
      question: "Can I use CAGR for a SIP?",
      answer:
        "No. CAGR works for one starting amount and one ending amount. When money goes in or comes out at different times, as in a SIP, the right measure is XIRR.",
    },
    {
      question: "Why does the tool need at least one year?",
      answer:
        "Turning a few months of growth into a yearly rate can exaggerate it. For periods under one year, look at the absolute return instead.",
    },
  ],
  note: "CAGR describes what happened between two values. It does not predict future returns.",
};

const schemeRateNote =
  "Uses one interest rate for every year. The government sets the rate and reviews it every quarter, so your real figure will differ if the rate changes. Scheme rules and rates were checked on 10 December 2026.";

const lowestBalanceLine =
  "Interest is worked out every month on the lowest balance between the end of the 5th day and the end of the month, and is added to the account once, at the end of the financial year.";

const depositTimingLines = [
  "Once a year: the tool assumes the whole deposit is made by 5 April, so it earns interest for all 12 months. Year-end balance = (opening balance + deposit) × (1 + rate ÷ 100).",
  "Every month: one twelfth is deposited by the 5th of each month, so the first instalment earns 12 months of interest and the last earns 1. Interest for the year = opening balance × rate + deposit × rate × 6.5 ÷ 12.",
] as const;

export const ppfTool: ToolCopyWithNote = {
  slug: "ppf-calculator",
  name: "PPF Calculator",
  cardLine: "What a Public Provident Fund account may grow to, year by year.",
  title: "PPF Calculator — Maturity Amount & Yearly Interest | AQVIK",
  description:
    "Estimate the maturity amount of a Public Provident Fund (PPF) account from your yearly deposit, the interest rate and the years, with a year-by-year table.",
  h1: "PPF calculator",
  intro:
    "Enter how much you deposit in a year, the interest rate and the number of years. See the balance at the end, the interest earned and a table for every year.",
  how: [
    lowestBalanceLine,
    ...depositTimingLines,
    "A deposit must be between ₹500 and ₹1.5 lakh in a financial year.",
    "Each year's interest is rounded to the paisa. Your passbook can differ by a few rupees because of rounding and the exact dates of your deposits.",
  ],
  faqs: [
    {
      question: "What is the PPF interest rate now?",
      answer:
        "The government kept it at 7.1% a year for October to December 2026, and it has been 7.1% since April 2020. The rate is reviewed every quarter, so check the current rate and enter it here.",
    },
    {
      question: "Why should I deposit by the 5th?",
      answer:
        "Interest for a month is paid on the lowest balance between the end of the 5th day and the end of the month. Money deposited after the 5th earns nothing for that month.",
    },
    {
      question: "How long does a PPF account run?",
      answer:
        "It matures 15 full financial years after the year in which it was opened, so the first term is a little over 15 years. After that it can be extended in blocks of 5 years, with or without further deposits.",
    },
    {
      question: "Is PPF interest taxable?",
      answer:
        "Under the current rules, PPF interest and the maturity amount are tax-free. A deduction for the deposit is available only under the old tax regime, within the overall ₹1.5 lakh limit for such savings.",
    },
  ],
  note: schemeRateNote,
};

export const ssyTool: ToolCopyWithNote = {
  slug: "ssy-calculator",
  name: "Sukanya Samriddhi Calculator",
  cardLine: "What a Sukanya Samriddhi (SSY) account for a girl child may be worth at maturity.",
  title: "Sukanya Samriddhi Yojana (SSY) Calculator — Maturity Amount | AQVIK",
  description:
    "Estimate what a Sukanya Samriddhi (SSY) account may be worth at maturity: deposits for 15 years, interest for 21, with a year-by-year table.",
  h1: "Sukanya Samriddhi (SSY) calculator",
  intro:
    "Enter the yearly deposit and the interest rate. Deposits are made for 15 years, and the account earns interest until it matures 21 years after it was opened.",
  how: [
    "Deposits are made for the first 15 years. The account then keeps earning interest until it matures, 21 years after it was opened.",
    lowestBalanceLine,
    ...depositTimingLines,
    "A deposit must be between ₹250 and ₹1.5 lakh in a financial year.",
    "Each year's interest is rounded to the paisa. Your passbook can differ by a few rupees because of rounding and the exact dates of your deposits.",
  ],
  faqs: [
    {
      question: "Who can open a Sukanya Samriddhi account?",
      answer:
        "A parent or legal guardian can open one in the name of a girl child who is below 10 years of age, at a post office or an authorised bank. A family can normally have accounts for two girls, with an exception for twins or triplets.",
    },
    {
      question: "What is the Sukanya Samriddhi interest rate now?",
      answer:
        "The government kept it at 8.2% a year for October to December 2026. The rate is reviewed every quarter, so check the current rate and enter it here.",
    },
    {
      question: "When can the money be taken out?",
      answer:
        "The account matures 21 years after it was opened. The scheme also allows a part withdrawal for the girl's education after she turns 18 or passes class 10, and closing the account at the time of her marriage after she is 18. This tool shows the case where nothing is taken out before maturity.",
    },
    {
      question: "What happens if I miss a year?",
      answer:
        "If less than ₹250 is deposited in a year, the account is treated as being in default. It can be revived within 15 years of opening by paying ₹250 plus ₹50 for each missed year.",
    },
  ],
  note: schemeRateNote,
};

export const stockAverageTool: ToolCopyWithNote = {
  slug: "stock-average-calculator",
  name: "Stock Average Calculator",
  cardLine: "Your average buy price when you bought the same share at different prices.",
  title: "Stock Average Calculator — Average Share Price | AQVIK",
  description:
    "Work out your average buy price per share when you bought the same share in several lots at different prices, with total quantity, total cost and the gain or loss at today's price.",
  h1: "Stock average calculator",
  intro:
    "Enter each purchase of the same share: how many you bought and at what price. See your average price per share and what you paid in total.",
  how: [
    "Total cost = the sum of quantity × price for every purchase.",
    "Average price = total cost ÷ total quantity, rounded to the paisa.",
    "If you enter the current price: value now = total quantity × current price, and gain or loss = value now − total cost.",
    "Brokerage, taxes and other charges are not included.",
  ],
  faqs: [
    {
      question: "What is the average price of a share?",
      answer:
        "It is the total money you paid for the shares divided by the number of shares you hold. If you bought 10 at ₹100 and 10 at ₹80, you paid ₹1,800 for 20 shares, so your average price is ₹90.",
    },
    {
      question: "Does buying more at a lower price reduce my loss?",
      answer:
        "It lowers your average price, but it also puts more money into the same share. If the price keeps falling, the loss in rupees grows. This tool only does the arithmetic; it does not say whether to buy.",
    },
    {
      question: "Is this the cost used for tax?",
      answer:
        "Not always. For capital gains, shares held in a demat account are treated as sold in the order they were bought, so the cost used for tax can differ from this average. Check with a tax adviser.",
    },
  ],
  note: "This is arithmetic on the numbers you enter. It is not a recommendation to buy, sell or hold any share.",
};

export const loanEligibilityTool: ToolCopyWithNote = {
  slug: "home-loan-eligibility-calculator",
  name: "Home Loan Eligibility Calculator",
  cardLine: "A rough idea of how much home loan your monthly income can support.",
  title: "Home Loan Eligibility Calculator — How Much Loan Can I Get? | AQVIK",
  description:
    "Estimate how much home loan your monthly income can support after the EMIs you already pay, at an interest rate and tenure you choose.",
  h1: "Home loan eligibility calculator",
  intro:
    "Enter your monthly take-home income, the EMIs you already pay, and the rate and tenure you expect. See the EMI you could carry and the loan it supports.",
  how: [
    "EMI limit = monthly income × the share of income you allow for all EMIs together.",
    "EMI available for the new loan = EMI limit − the EMIs you already pay.",
    "Loan amount = available EMI × ((1 + r)^n − 1) ÷ (r × (1 + r)^n), where r is the monthly rate (yearly rate ÷ 12 ÷ 100) and n is the number of months. This is the EMI formula turned around.",
    "Home budget = loan amount + the down payment you enter.",
  ],
  faqs: [
    {
      question: "What share of income should I allow for EMIs?",
      answer:
        "It is your call. Lenders set their own limit, often somewhere around 40% to 50% of take-home income for all EMIs together, and it varies with the lender and your income. A lower share leaves more room for other expenses.",
    },
    {
      question: "Will a bank lend me exactly this amount?",
      answer:
        "Not necessarily. A lender also looks at your credit score, age, job, other debts and the value of the property, and lends only a part of the property's value. Treat this as a starting estimate.",
    },
    {
      question: "How can the amount go up?",
      answer:
        "In this sum, a longer tenure, a lower rate, closing existing loans or adding a co-applicant's income all raise the amount. A longer tenure also means paying more interest in total.",
    },
  ],
  note: "A lender decides the final amount after checking your documents, credit history and the property. Enter the rate from your lender; this tool does not know current rates.",
};
