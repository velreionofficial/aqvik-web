import type { Metadata } from "next";

import { toolMetadata } from "@/lib/seo";
import { LumpsumCalculator } from "@/components/tools/lumpsum-calculator";
import { ToolPage } from "@/components/tools/tool-page";
import { lumpsumTool as tool } from "@/content/tools3";

export const metadata: Metadata = toolMetadata({
  title: tool.title,
  description: tool.description,
  path: `/tools/${tool.slug}`,
});

export default function Page() {
  return (
    <ToolPage slug={tool.slug} h1={tool.h1} intro={tool.intro} how={tool.how} faqs={tool.faqs} note={tool.note}>
      <LumpsumCalculator />
    </ToolPage>
  );
}
