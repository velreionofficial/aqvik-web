import type { Metadata } from "next";

import { Container } from "@/components/layout/container";
import { SharedBooksView } from "./shared-books";

export const metadata: Metadata = {
  title: "Books shared with you",
  robots: { index: false, follow: false },
};

export default function SharedBooksPage() {
  return (
    <Container className="py-10">
      <SharedBooksView />
    </Container>
  );
}
