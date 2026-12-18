import type { Metadata } from "next";

import { Container } from "@/components/layout/container";
import { Dashboard } from "./dashboard";

export const metadata: Metadata = {
  title: "Your AQVIK",
  robots: { index: false, follow: false },
};

export default function AppPage() {
  return (
    <Container className="py-10">
      <Dashboard />
    </Container>
  );
}
