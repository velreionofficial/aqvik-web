import type { Metadata } from "next";

import { HomeHub } from "@/components/sections/home-hub";
import { Hero } from "@/components/sections/hero";
import { ProofStrip } from "@/components/sections/proof-strip";
import { SharedMoney } from "@/components/sections/shared-money";
import { Features } from "@/components/sections/features";
import { ProductPreview } from "@/components/sections/product-preview";
import { Trust } from "@/components/sections/trust";
import { Roadmap } from "@/components/sections/roadmap";
import { BetaAccess } from "@/components/beta/beta-access";
import { Founder } from "@/components/sections/founder";
import { Faq } from "@/components/sections/faq";
import { FinalCta } from "@/components/sections/final-cta";
import { faqs } from "@/content/home";
import { siteConfig } from "@/content/site";

export const metadata: Metadata = {
  title: { absolute: siteConfig.homeTitle },
  description: siteConfig.description,
  alternates: { canonical: "/" },
};

const faqStructuredData = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: { "@type": "Answer", text: faq.answer },
  })),
};

/** IPO statuses on the hub depend on today's date in India, so the page is rebuilt every hour. */
export const revalidate = 3600;

/** Hub first (9 Dec 2026): tools, IPO calendar and the book; then the app, in the order of the 24 Sep 2026 brief. */
export default function HomePage() {
  return (
    <>
      <HomeHub />
      <Hero />
      <ProofStrip />
      <SharedMoney />
      <Features />
      <ProductPreview />
      <Trust />
      <Roadmap />
      <BetaAccess />
      <Founder />
      <Faq />
      <FinalCta />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqStructuredData) }}
      />
    </>
  );
}
