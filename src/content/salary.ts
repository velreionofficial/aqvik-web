import type { ToolCopyWithNote } from "@/content/tools";

/**
 * Copy for the gratuity and HRA exemption calculators. The rules here were
 * checked on 10 Dec 2026: gratuity under the Code on Social Security, 2020 (in
 * force from 21 Nov 2025), and HRA under Rule 279 of the Income-tax Rules,
 * 2026 for tax year 2026-27. Update them when the law changes.
 */

export const gratuityTool: ToolCopyWithNote = {
  slug: "gratuity-calculator",
  name: "Gratuity Calculator",
  cardLine: "The gratuity due on your last drawn wages and your years of service.",
  title: "Gratuity Calculator India 2026 — 15/26 Formula | AQVIK",
  description:
    "Calculate gratuity from your last drawn basic pay plus DA and your years of service, with the 15/26 formula, the ₹20 lakh ceiling and the one-year rule for fixed-term employees.",
  h1: "Gratuity calculator",
  intro:
    "Enter your last drawn monthly wages (basic pay plus dearness allowance) and how long you have worked for the employer. See the gratuity by the formula in the law.",
  how: [
    "Gratuity = last drawn monthly wages × 15 ÷ 26 × years of service. That is 15 days' wages for each year, with a month taken as 26 working days.",
    "Years of service are completed years, and a part of a year longer than six months counts as one more year. 7 years 7 months counts as 8 years; 7 years 6 months counts as 7.",
    "Fixed-term employees are paid in proportion to the time worked: wages × 15 ÷ 26 × months ÷ 12.",
    "The amount under the law is limited to ₹20 lakh. An employer can pay more under its own terms.",
    "The law is the Code on Social Security, 2020, in force from 21 November 2025. It kept the formula of the Payment of Gratuity Act, 1972.",
  ],
  faqs: [
    {
      question: "Who gets gratuity?",
      answer:
        "An employee who leaves after at least five years of continuous service with the employer, on resignation, retirement or termination. The five-year condition does not apply on death or disablement. A fixed-term employee qualifies after one year, in proportion to the time worked.",
    },
    {
      question: "What counts as wages?",
      answer:
        "Basic pay plus dearness allowance, as last drawn. Under the Code, if the allowances left out of wages add up to more than half of your total pay, the extra is counted as wages. Ask your employer which wage figure it uses for you.",
    },
    {
      question: "Is gratuity taxable?",
      answer:
        "For non-government employees, gratuity is tax-free up to the amount the formula gives, within a lifetime limit of ₹20 lakh. Anything above that is taxed as salary. Check your own case with a tax adviser.",
    },
    {
      question: "When does the employer have to pay?",
      answer:
        "The law requires gratuity to be paid within 30 days of the date it becomes payable. Ask your employer or the labour department if it is delayed.",
    },
  ],
  note: "Covers employees paid monthly who come under the gratuity law. Seasonal work, piece-rate wages and government service follow different rules. Rules were checked on 10 December 2026.",
};

export const hraTool: ToolCopyWithNote = {
  slug: "hra-calculator",
  name: "HRA Calculator",
  cardLine: "How much of your house rent allowance is tax-free for 2026-27 under the old regime.",
  title: "HRA Calculator 2026-27 — HRA Exemption, 8 Cities at 50% | AQVIK",
  description:
    "Work out the tax-free part of your house rent allowance (HRA) for tax year 2026-27: the lowest of three limits, with the 50% limit that now covers eight cities. Old regime only.",
  h1: "HRA exemption calculator",
  intro:
    "Enter your monthly basic salary, the HRA you receive and the rent you pay. See how much HRA is tax-free for tax year 2026-27 (1 April 2026 to 31 March 2027) and which limit decides it.",
  how: [
    "The tax-free part of HRA is the lowest of three amounts: (a) the HRA you received; (b) the rent you paid minus 10% of salary; (c) 50% of salary if you live in one of eight cities, or 40% anywhere else.",
    "The eight cities for tax year 2026-27 are Mumbai, Kolkata, Delhi, Chennai, Hyderabad, Pune, Ahmedabad and Bengaluru. The last four were added from 1 April 2026 by Rule 279 of the Income-tax Rules, 2026.",
    "Salary here means basic pay, plus dearness allowance where your terms of employment provide for it, plus commission paid as a fixed percentage of turnover. Other allowances are left out.",
    "The tool takes the same figures for all 12 months. If your salary, rent or city changed during the year, the exemption is worked out separately for each period.",
    "The exemption is available only under the old tax regime.",
  ],
  faqs: [
    {
      question: "Can I claim HRA under the new tax regime?",
      answer:
        "No. The HRA exemption is available only if you choose the old regime. Under the new regime the whole HRA is taxable.",
    },
    {
      question: "I live in my own house. Can I claim HRA?",
      answer:
        "No. The exemption needs rent that you actually pay for the home you live in. With no rent paid, the second limit is zero, so nothing is exempt.",
    },
    {
      question: "Which cities get the 50% limit?",
      answer:
        "Mumbai, Kolkata, Delhi, Chennai, Hyderabad, Pune, Ahmedabad and Bengaluru, for tax year 2026-27. Every other place uses 40%.",
    },
    {
      question: "What proof does my employer need?",
      answer:
        "Rent receipts or a rent agreement. If your rent for the year is more than ₹1 lakh, you also have to give the landlord's PAN.",
    },
  ],
  note: "For tax year 2026-27 under the Income-tax Act, 2025. Rules were checked on 10 December 2026. Confirm your own case with a chartered accountant.",
};
