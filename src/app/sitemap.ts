import type { MetadataRoute } from "next";

import { books, readingOrder } from "@/content/books";
import { audioEpisodes, audioHref } from "@/content/books/audio";
import { publishedIpos } from "@/content/ipos";
import { siteConfig } from "@/content/site";

const routes = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/contact", priority: 0.6, changeFrequency: "monthly" },
  { path: "/delete-account", priority: 0.5, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.4, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.4, changeFrequency: "yearly" },
  { path: "/tools", priority: 0.7, changeFrequency: "monthly" },
  { path: "/tools/spending-and-statements", priority: 0.7, changeFrequency: "monthly" },
  { path: "/tools/loans-and-credit", priority: 0.7, changeFrequency: "monthly" },
  { path: "/tools/savings-and-investing", priority: 0.7, changeFrequency: "monthly" },
  { path: "/tools/income-tax-and-gst", priority: 0.7, changeFrequency: "monthly" },
  { path: "/tools/business-and-gst", priority: 0.7, changeFrequency: "monthly" },
  { path: "/tools/bills-and-receipts", priority: 0.7, changeFrequency: "monthly" },
  { path: "/tools/emi-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/sip-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/swp-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/gst-invoice-generator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/gst-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/bill-maker", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/quotation-maker", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/bill-of-supply", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/delivery-challan", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/credit-debit-note", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/rent-receipt", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/loan-prepayment-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/credit-card-interest-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/fd-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/rd-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/financial-ratio-analyzer", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/inflation-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/flat-vs-reducing-rate-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/goal-planner", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/byaj-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/bank-statement-analyzer", priority: 0.9, changeFrequency: "monthly" },
  { path: "/tools/ipo-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/income-tax-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/gst-rate-changes", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/lumpsum-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/cagr-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/stock-average-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/ppf-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/ssy-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/home-loan-eligibility-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/gratuity-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/hra-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/salary-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/epf-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/nps-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/apy-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/profit-margin-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/ipo", priority: 0.8, changeFrequency: "daily" },
  { path: "/books", priority: 0.7, changeFrequency: "weekly" },
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const pages = routes.map((route) => ({
    url: new URL(route.path, siteConfig.url).toString(),
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
  // Published IPOs only; drafts never reach the sitemap.
  const ipos = publishedIpos().map((ipo) => ({
    url: new URL(`/ipo/${ipo.slug}`, siteConfig.url).toString(),
    lastModified: new Date(`${ipo.verifiedOn}T00:00:00+05:30`),
    changeFrequency: "daily" as const,
    priority: 0.7,
  }));
  const bookPages = books.flatMap((b) => [
    { url: new URL(`/books/${b.slug}`, siteConfig.url).toString(), lastModified, changeFrequency: "weekly" as const, priority: 0.7 },
    ...[...readingOrder(b, "hinglish"), ...readingOrder(b, "hindi")].map((o) => ({ url: new URL(o.href, siteConfig.url).toString(), lastModified, changeFrequency: "monthly" as const, priority: 0.6 })),
  ]);
  const audioPages = audioEpisodes.map((a) => ({ url: new URL(audioHref(a.book, a.caseSlug), siteConfig.url).toString(), lastModified, changeFrequency: "monthly" as const, priority: 0.6 }));
  return [...pages, ...ipos, ...bookPages, ...audioPages];
}
