import type { Metadata } from "next";

import { toolMetadata } from "@/lib/seo";
import { StockAverageCalculator } from "@/components/tools/stock-average-calculator";
import { ToolPage } from "@/components/tools/tool-page";
import { stockAverageTool as tool } from "@/content/tools3";

export const metadata: Metadata = toolMetadata({
  title: tool.title,
  description: tool.description,
  path: `/tools/${tool.slug}`,
});

export default function Page() {
  return (
    <ToolPage slug={tool.slug} h1={tool.h1} intro={tool.intro} how={tool.how} faqs={tool.faqs} note={tool.note}>
      <StockAverageCalculator />
    </ToolPage>
  );
}
