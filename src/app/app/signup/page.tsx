import type { Metadata } from "next";

import { Container } from "@/components/layout/container";
import { AccountForm } from "../login/account-form";

export const metadata: Metadata = {
  title: "Create your AQVIK account · AQVIK",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Container className="py-24">
      <div className="mx-auto max-w-sm">
        <h1 className="text-3xl font-semibold">Create your AQVIK account</h1>
        <p className="mt-3 text-sm text-muted">Free. The same account works here and in the app.</p>
        <AccountForm kind="signup" />
      </div>
    </Container>
  );
}
