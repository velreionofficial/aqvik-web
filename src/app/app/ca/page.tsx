import type { Metadata } from "next";

import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/layout/container";
import { SharedBooksView } from "./shared-books";

export const metadata: Metadata = {
  title: "Books shared with you",
  robots: { index: false, follow: false },
};

export default function SharedBooksPage() {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-hairline bg-background">
        <Container className="flex h-16 items-center justify-between">
          <Logo size={26} />
          <Link href="/app" className="rounded-xl border border-hairline-strong px-4 py-2 text-sm hover:bg-surface">Back to my AQVIK</Link>
        </Container>
      </header>
      <Container className="py-8">
        <SharedBooksView />
      </Container>
    </>
  );
}
